import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Link2,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PartnerStore, Product, ServiceItem, UserProfile } from '../types';
import { safeFetchJson } from '../utils/safeFetchJson';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface AssistantServerConfig {
  configured: boolean;
  mode: 'gemini' | 'custom_api' | 'unconfigured';
  activeEnvVarName: string | null;
  configuredEndpointsCount?: number;
  configuredEndpointVars?: string[];
  invalidCustomUrl?: boolean;
  missingCustomUrl?: boolean;
  sttProvider: 'custom_api' | 'browser_open';
  ttsProvider: 'custom_api' | 'browser_open';
  voiceInputAvailable: boolean;
  voiceOutputAvailable: boolean;
  expectedEnvVars: string[];
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface AiAssistantWidgetProps {
  products: Product[];
  services: ServiceItem[];
  partnerStores: PartnerStore[];
  userProfile: UserProfile | null;
}

const QUICK_PROMPTS = [
  'Como cadastro meus produtos para vender?',
  'Quais formas de pagamento e APIs o site usa?',
  'Como funciona o rastreamento por GPS?',
  'Como crio e gerencio serviços no painel?',
  'Como configuro a minha API na Vercel?',
];

function createMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function getPreferredAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) {
        reject(new Error('Falha ao converter áudio gravado.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Erro ao ler arquivo de áudio.'));
    reader.readAsDataURL(blob);
  });
}

function cleanTextForSpeech(rawText: string): string {
  return rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpeechChunks(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]?/g) || [text];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if ((current + ' ' + sentence).trim().length <= 180) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      current = sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

function pickPortugueseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === 'pt-br') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('pt')) ||
    null
  );
}

export const AiAssistantWidget: React.FC<AiAssistantWidgetProps> = ({
  products,
  services,
  partnerStores,
  userProfile,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [serverConfig, setServerConfig] = useState<AssistantServerConfig | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Olá! Sou o assistente da Vértice Commerce. Você pode digitar ou tocar no microfone para falar comigo, e ativar o alto-falante para ouvir minhas explicações sobre vendas, pagamentos, entregas por GPS e painel.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const recognizedTextRef = useRef<string>('');
  const speechSessionRef = useRef<number>(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);

  const chatAddress =
    typeof window !== 'undefined'
      ? `${window.location.origin}/assistente`
      : '/assistente';

  const stopPlayback = useCallback(() => {
    speechSessionRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingMessageId(null);
  }, []);

  const stopRecordingTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const stopBrowserRecognition = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.abort();
      } catch {
        // Ignore already stopped recognition
      }
      speechRecRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      stopRecordingTracks();
      stopBrowserRecognition();
    };
  }, [stopPlayback, stopRecordingTracks, stopBrowserRecognition]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, audioNotice]);

  useEffect(() => {
    let cancelled = false;
    safeFetchJson<AssistantServerConfig>('/api/assistant/config')
      .then((res) => {
        if (!cancelled && res.ok && res.data && typeof res.data.configured === 'boolean') {
          setServerConfig(res.data);
        }
      })
      .catch(() => {
        // Keep open browser audio defaults
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const speakViaBrowser = useCallback((messageId: string, rawText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setAudioNotice(
        'Este navegador não suporta alto-falante nativo. Configure CUSTOM_TTS_API_URL na Vercel para usar áudio externo.'
      );
      return;
    }

    const cleaned = cleanTextForSpeech(rawText);
    if (!cleaned) return;

    const sessionId = speechSessionRef.current + 1;
    speechSessionRef.current = sessionId;
    window.speechSynthesis.cancel();

    const chunks = splitSpeechChunks(cleaned);
    const ptVoice = pickPortugueseVoice();
    setPlayingMessageId(messageId);

    const speakNext = (index: number) => {
      if (speechSessionRef.current !== sessionId || index >= chunks.length) {
        if (speechSessionRef.current === sessionId) {
          setPlayingMessageId(null);
        }
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = 'pt-BR';
      utterance.rate = 1.02;
      if (ptVoice) {
        utterance.voice = ptVoice;
      }
      utterance.onend = () => {
        speakNext(index + 1);
      };
      utterance.onerror = () => {
        if (speechSessionRef.current === sessionId) {
          setPlayingMessageId(null);
        }
      };
      window.speechSynthesis.speak(utterance);
    };

    speakNext(0);
  }, []);

  const speakMessage = useCallback(
    async (messageId: string, text: string) => {
      if (playingMessageId === messageId) {
        stopPlayback();
        return;
      }

      stopPlayback();
      setAudioNotice(null);

      if (!serverConfig || serverConfig.ttsProvider !== 'custom_api') {
        speakViaBrowser(messageId, text);
        return;
      }

      setTtsLoadingId(messageId);
      try {
        const res = await safeFetchJson<{
          useBrowserSpeech?: boolean;
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        }>('/api/assistant/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });

        if (!res.ok) {
          throw new Error(res.errorText || 'Não foi possível reproduzir o áudio da resposta.');
        }

        const data = res.data;
        if (!data || data.useBrowserSpeech || !data.audioBase64) {
          speakViaBrowser(messageId, text);
          return;
        }

        const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'audio/mpeg';
        const binaryString = atob(data.audioBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mimeType });
        const objectUrl = URL.createObjectURL(blob);
        activeAudioUrlRef.current = objectUrl;

        const audio = new Audio(objectUrl);
        activeAudioRef.current = audio;
        setPlayingMessageId(messageId);

        audio.onended = () => {
          stopPlayback();
        };
        audio.onerror = () => {
          stopPlayback();
          setAudioNotice('Não foi possível tocar o áudio retornado pela API.');
        };

        await audio.play();
      } catch (err: unknown) {
        stopPlayback();
        const msg =
          err instanceof Error
            ? err.message
            : 'Erro ao reproduzir voz no alto-falante.';
        setAudioNotice(msg);
      } finally {
        setTtsLoadingId(null);
      }
    },
    [playingMessageId, serverConfig, speakViaBrowser, stopPlayback]
  );

  const sendMessage = useCallback(
    async (textToSend: string, shouldSpeakReply?: boolean) => {
      const trimmed = textToSend.trim();
      if (!trimmed || loading) return;

      setAudioNotice(null);
      const userMsg: ChatMessage = {
        id: createMessageId(),
        role: 'user',
        text: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setLoading(true);

      try {
        const res = await safeFetchJson<{ reply?: string; error?: string }>('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            context: {
              userRole: userProfile?.role || 'visitante',
              userName: userProfile?.displayName || '',
              products: products
                .filter((p) => p.active)
                .slice(0, 10)
                .map((p) => ({
                  title: p.title,
                  price: p.price,
                  storeName: p.storeName,
                })),
              services: services
                .filter((s) => s.active)
                .slice(0, 8)
                .map((s) => ({
                  title: s.title,
                  price: s.price,
                  deliveryDays: s.deliveryDays,
                })),
              partnerStores: partnerStores
                .filter((l) => l.active)
                .slice(0, 6)
                .map((l) => ({
                  name: l.name,
                  category: l.category,
                  city: l.city,
                })),
            },
          }),
        });

        if (!res.ok || !res.data) {
          throw new Error(res.errorText || 'Falha ao consultar o assistente.');
        }

        const replyText = res.data.reply || 'Sem resposta no momento.';
        const replyMsgId = createMessageId();
        setMessages((prev) => [
          ...prev,
          { id: replyMsgId, role: 'model', text: replyText },
        ]);

        if (shouldSpeakReply ?? autoSpeak) {
          void speakMessage(replyMsgId, replyText);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Não foi possível conectar com a API de IA.';
        setMessages((prev) => [
          ...prev,
          { id: createMessageId(), role: 'model', text: msg },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [
      autoSpeak,
      loading,
      messages,
      partnerStores,
      products,
      services,
      speakMessage,
      userProfile?.displayName,
      userProfile?.role,
    ]
  );

  const startOrStopRecording = async () => {
    if (isRecording) {
      if (speechRecRef.current) {
        speechRecRef.current.stop();
        return;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    stopPlayback();
    setAudioNotice(null);

    const useCustomSttApi = serverConfig?.sttProvider === 'custom_api';
    const SpeechRecCtor = getSpeechRecognitionCtor();

    if (!useCustomSttApi && SpeechRecCtor) {
      try {
        recognizedTextRef.current = '';
        const recognition = new SpeechRecCtor();
        recognition.lang = 'pt-BR';
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
          let fullTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            fullTranscript += event.results[i][0]?.transcript || '';
          }
          const clean = fullTranscript.trim();
          recognizedTextRef.current = clean;
          setInput(clean);
        };

        recognition.onerror = (event) => {
          setIsRecording(false);
          speechRecRef.current = null;
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setAudioNotice(
              'Permissão do microfone negada. Libere o acesso ao microfone no navegador.'
            );
          } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
            setAudioNotice('Não foi possível captar áudio pelo microfone. Tente novamente.');
          }
        };

        recognition.onend = () => {
          setIsRecording(false);
          speechRecRef.current = null;
          const spoken = recognizedTextRef.current.trim();
          recognizedTextRef.current = '';
          if (spoken) {
            void sendMessage(spoken, true);
          }
        };

        speechRecRef.current = recognition;
        setIsRecording(true);
        recognition.start();
        return;
      } catch {
        setIsRecording(false);
        speechRecRef.current = null;
        setAudioNotice('Não foi possível iniciar o microfone neste navegador.');
        return;
      }
    }

    if (!useCustomSttApi && !SpeechRecCtor) {
      setAudioNotice(
        'Reconhecimento nativo indisponível neste navegador. Configure CUSTOM_STT_API_URL na Vercel ou use Chrome/Edge.'
      );
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setAudioNotice('Seu navegador não suporta gravação pelo microfone.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = getPreferredAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const chunks = [...audioChunksRef.current];
        audioChunksRef.current = [];
        stopRecordingTracks();

        if (chunks.length === 0) {
          setAudioNotice('Nenhum áudio capturado. Tente falar mais perto do microfone.');
          return;
        }

        const audioBlob = new Blob(chunks, { type: recordedMime });
        if (audioBlob.size < 400) {
          setAudioNotice('Gravação muito curta. Fale por pelo menos 1 segundo.');
          return;
        }

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const trRes = await safeFetchJson<{ transcript?: string; error?: string }>(
            '/api/assistant/transcribe',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64,
                mimeType: recordedMime,
              }),
            }
          );
          if (!trRes.ok || !trRes.data) {
            throw new Error(trRes.errorText || 'Erro ao transcrever o áudio.');
          }
          const transcript = typeof trRes.data.transcript === 'string' ? trRes.data.transcript.trim() : '';
          if (!transcript) {
            throw new Error('Não foi possível entender o áudio gravado.');
          }

          await sendMessage(transcript, true);
        } catch (err: unknown) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Erro ao processar áudio do microfone.';
          setAudioNotice(msg);
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      stopRecordingTracks();
      setIsRecording(false);
      setAudioNotice(
        'Permissão do microfone negada ou dispositivo indisponível. Libere o microfone no navegador.'
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(chatAddress);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-700 mb-1">
            Atendimento Inteligente por Voz & Texto
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Chat Oficial do Robô Assistente
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Tire dúvidas sobre produtos, pagamentos por Cartão/Pix/Boleto, rastreamento GPS ou aprenda a cadastrar suas vendas usando texto ou microfone.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shrink-0">
          <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs font-mono-num text-slate-700 max-w-[230px] sm:max-w-[290px] truncate">
            {chatAddress}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyAddress()}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUrl ? 'Copiado' : 'Copiar link'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Quick Prompts & API Info */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Bot className="w-5 h-5 text-blue-700 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Status da API & Voz</h2>
                <p className="text-xs text-slate-500">
                  {serverConfig?.configured
                    ? `Conectada (${serverConfig.activeEnvVarName || 'Vercel'})`
                    : 'Aguardando configuração na Vercel'}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
              <p>
                <strong>Microfone e Alto-falante:</strong> Abertos em português (`pt-BR`).
              </p>
              <p>
                <strong>Endereço direto:</strong>{' '}
                <span className="font-mono-num text-slate-800">/assistente</span>
              </p>
              {serverConfig && (serverConfig.configuredEndpointsCount ?? 0) > 1 && (
                <p>
                  <strong>Rotas ativas (failover):</strong>{' '}
                  {serverConfig.configuredEndpointsCount} de 1 a 10
                </p>
              )}
            </div>

            {serverConfig && !serverConfig.configured && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
                <strong>Variáveis na Vercel:</strong> configure{' '}
                <code className="font-mono bg-amber-100 px-1 rounded">CUSTOM_AI_API_URL</code> (ou{' '}
                <code className="font-mono bg-amber-100 px-1 rounded">CUSTOM_AI_API_URL_1</code> até{' '}
                <code className="font-mono bg-amber-100 px-1 rounded">CUSTOM_AI_API_URL_10</code>) +{' '}
                <code className="font-mono bg-amber-100 px-1 rounded">CUSTOM_AI_API_KEY</code>.
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Perguntas Rápidas</h2>
            <div className="space-y-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading || transcribing || isRecording}
                  onClick={() => void sendMessage(q)}
                  className="w-full text-left px-3 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right column: Dedicated Chat Window */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col h-[580px] overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bot className="w-5 h-5 text-blue-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-none truncate">
                  Assistente Vértice
                </p>
                <p className="text-[11px] text-slate-300 mt-1 truncate">
                  {serverConfig?.configured
                    ? `API ativa (${serverConfig.activeEnvVarName || 'Vercel'}) · Áudio aberto`
                    : 'Áudio aberto · Pronto para atender'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !autoSpeak;
                setAutoSpeak(next);
                if (!next) {
                  stopPlayback();
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                autoSpeak
                  ? 'bg-blue-700 text-white hover:bg-blue-600'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title={
                autoSpeak
                  ? 'Alto-falante automático ligado (clique para silenciar)'
                  : 'Alto-falante automático desligado (clique para ativar)'
              }
            >
              {autoSpeak ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span>{autoSpeak ? 'Voz ativa' : 'Mudo'}</span>
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50"
          >
            {messages.map((msg) => {
              const isPlaying = playingMessageId === msg.id;
              const isLoadingAudio = ttsLoadingId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-blue-700 text-white'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.role === 'model' && (
                    <button
                      type="button"
                      disabled={isLoadingAudio}
                      onClick={() => void speakMessage(msg.id, msg.text)}
                      className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-600 hover:text-blue-700 bg-white border border-slate-200 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {isLoadingAudio ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Carregando áudio...</span>
                        </>
                      ) : isPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                          <span className="text-rose-700">Parar áudio</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Ouvir no alto-falante</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}

            {(loading || transcribing) && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 text-slate-600 rounded-xl px-4 py-2.5 text-xs flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                  <span>
                    {transcribing
                      ? 'Transcrevendo sua fala...'
                      : 'Elaborando resposta...'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {audioNotice && (
            <div className="px-4 py-2.5 bg-rose-50 border-t border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
              <span>{audioNotice}</span>
              <button
                type="button"
                onClick={() => setAudioNotice(null)}
                className="text-rose-700 hover:text-rose-900 font-semibold shrink-0 cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="p-4 bg-white border-t border-slate-200 flex items-center gap-2.5"
          >
            <button
              type="button"
              disabled={loading || transcribing}
              onClick={() => void startOrStopRecording()}
              className={`p-3 rounded-xl transition-colors shrink-0 cursor-pointer ${
                isRecording
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-50'
              }`}
              title={
                isRecording
                  ? 'Parar microfone e enviar'
                  : 'Falar pelo microfone'
              }
              aria-label={isRecording ? 'Parar gravação' : 'Falar no microfone'}
            >
              {isRecording ? (
                <Square className="w-4 h-4 fill-white" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              disabled={transcribing}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isRecording
                  ? 'Ouvindo você falar...'
                  : 'Digite sua pergunta ou toque no microfone...'
              }
              className="flex-1 min-w-0 px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-700 disabled:bg-slate-50"
            />

            <button
              type="submit"
              disabled={loading || transcribing || isRecording || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-medium rounded-xl transition-colors shrink-0 cursor-pointer"
              aria-label="Enviar mensagem"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
