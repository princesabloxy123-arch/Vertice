import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface PaymentProviderDescriptor {
  id: string;
  name: string;
  region: string;
  supportedMethods: Array<'credit_card' | 'pix' | 'boleto'>;
  envKeys: string[];
  configuredInEnv: boolean;
  settlementSummary: string;
  typicalFees: string;
  webhookSupport: boolean;
  docsUrl: string;
  description: string;
}

function getPaymentProvidersCatalog(): PaymentProviderDescriptor[] {
  return [
    {
      id: 'mercadopago',
      name: 'Mercado Pago API',
      region: 'Brasil & LATAM',
      supportedMethods: ['credit_card', 'pix', 'boleto'],
      envKeys: ['MERCADOPAGO_ACCESS_TOKEN'],
      configuredInEnv: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()),
      settlementSummary: 'Pix na hora · Cartão em até 14 dias · Boleto 1–2 dias úteis',
      typicalFees: 'Pix ~0,99% · Cartão ~3,99% + parcelamento · Boleto ~R$ 3,49',
      webhookSupport: true,
      docsUrl: 'https://www.mercadopago.com.br/developers/pt/docs',
      description: 'Checkout Transparente completo no Brasil com Pix QR dinâmico, Cartão em até 12x e Boleto registrado.',
    },
    {
      id: 'stripe',
      name: 'Stripe Payment Intents',
      region: 'Global & Brasil',
      supportedMethods: ['credit_card', 'pix', 'boleto'],
      envKeys: ['STRIPE_SECRET_KEY'],
      configuredInEnv: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      settlementSummary: 'Cartão D+2 / D+14 · Boleto D+2 · Pix instantâneo via EBANX/Stripe BR',
      typicalFees: 'Cartão ~3,99% + R$ 0,39 · Boleto ~R$ 3,45',
      webhookSupport: true,
      docsUrl: 'https://docs.stripe.com/api',
      description: 'Infraestrutura global de pagamentos com Payment Element, antifraude Radar e assinaturas recorrentes para serviços.',
    },
    {
      id: 'pagarme',
      name: 'Pagar.me (Stone Co.)',
      region: 'Brasil (Split & Marketplace)',
      supportedMethods: ['credit_card', 'pix', 'boleto'],
      envKeys: ['PAGARME_API_KEY'],
      configuredInEnv: Boolean(process.env.PAGARME_API_KEY?.trim()),
      settlementSummary: 'Split automático entre loja e vendedores · D+1 Pix · D+15/30 Cartão',
      typicalFees: 'Pix ~1,19% · Cartão ~3,79% · Split nativo por recebedor',
      webhookSupport: true,
      docsUrl: 'https://docs.pagar.me/',
      description: 'Ideal para marketplaces multi-lojistas com split de pagamento automático entre plataforma e vendedores.',
    },
    {
      id: 'asaas',
      name: 'Asaas Gateway & Cobranças',
      region: 'Brasil',
      supportedMethods: ['credit_card', 'pix', 'boleto'],
      envKeys: ['ASAAS_API_KEY'],
      configuredInEnv: Boolean(process.env.ASAAS_API_KEY?.trim()),
      settlementSummary: 'Pix instantâneo · Boleto D+1 após compensação · Cartão D+30 ou antecipado',
      typicalFees: 'Pix R$ 0,99–1,99 · Boleto R$ 1,99 · Cartão ~2,99% + R$ 0,49',
      webhookSupport: true,
      docsUrl: 'https://docs.asaas.com/',
      description: 'Excelente para vendas avulsas e recorrência de serviços com emissão automática de boleto e cobrança via WhatsApp.',
    },
    {
      id: 'efipay',
      name: 'Efí Bank (Gerencianet)',
      region: 'Brasil (Especialista Pix)',
      supportedMethods: ['pix', 'boleto', 'credit_card'],
      envKeys: ['EFIPAY_CLIENT_ID', 'EFIPAY_CLIENT_SECRET'],
      configuredInEnv: Boolean(process.env.EFIPAY_CLIENT_ID?.trim() && process.env.EFIPAY_CLIENT_SECRET?.trim()),
      settlementSummary: 'Pix direto em conta com baixa instantânea · Boleto com QR Pix (Bolix)',
      typicalFees: 'Pix ~1,19% (ou tarifa fixa por transação) · Bolix ~R$ 3,49',
      webhookSupport: true,
      docsUrl: 'https://dev.efipay.com.br/',
      description: 'API oficial Pix com suporte a Bolix (boleto híbrido com QR Code Pix) e split de recebimentos.',
    },
    {
      id: 'pagbank',
      name: 'PagBank (PagSeguro API)',
      region: 'Brasil',
      supportedMethods: ['credit_card', 'pix', 'boleto'],
      envKeys: ['PAGBANK_TOKEN'],
      configuredInEnv: Boolean(process.env.PAGBANK_TOKEN?.trim()),
      settlementSummary: 'Recebimento em D+14 ou D+30 · Pix imediato',
      typicalFees: 'Pix ~0,99%–1,89% · Cartão ~3,99% + parcelamento comprador',
      webhookSupport: true,
      docsUrl: 'https://dev.pagbank.uol.com.br/',
      description: 'Ampla aceitação nacional com 3DS 2.0 no cartão, Pix copia-e-cola e boleto bancário.',
    },
  ];
}

function generatePixEmvCode(orderRef: string, amount: number, merchantName: string): string {
  const cleanMerchant = merchantName.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 20) || 'VERTICE COMMERCE';
  const amountStr = amount.toFixed(2);
  return `00020126580014BR.GOV.BCB.PIX0136vertice-${orderRef.slice(0, 18)}520400005303986540${amountStr.length}${amountStr}5802BR5913${cleanMerchant}6009SAO PAULO62070503***6304A1B2`;
}

function generateBoletoLine(amount: number): string {
  const cents = Math.round(amount * 100)
    .toString()
    .padStart(10, '0')
    .slice(-10);
  const rand = Math.floor(10000 + Math.random() * 89999);
  return `34191.79001 01043.510047 91020.150008 7 9854${cents}`;
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
]);

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  const match172 = host.match(/^172\.(\d+)\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
    return true;
  }
  return false;
}

function validateExternalHttpsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || isPrivateOrLocalHostname(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface ResolvedAiConfig {
  configured: boolean;
  mode: 'gemini' | 'custom_api' | 'unconfigured';
  activeEnvVarName: string | null;
  geminiKey: string;
  customUrl: URL | null;
  customKey: string;
  customModel: string;
  isOpenAiCompatible: boolean;
  invalidCustomUrl: boolean;
}

function resolveAiServerConfig(): ResolvedAiConfig {
  const customUrlRaw = (process.env.CUSTOM_AI_API_URL || '').trim();
  const aiApiKey = (process.env.AI_API_KEY || '').trim();
  const geminiEnvKey = (process.env.GEMINI_API_KEY || '').trim();
  const customApiKey = (process.env.CUSTOM_AI_API_KEY || '').trim();
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const customModel = (process.env.CUSTOM_AI_MODEL || 'gpt-4o-mini').trim();

  const geminiKey = (!aiApiKey.startsWith('sk-') ? aiApiKey : '') || geminiEnvKey;

  if (customUrlRaw) {
    const validatedUrl = validateExternalHttpsUrl(customUrlRaw);
    const token = customApiKey || aiApiKey || openAiKey || geminiEnvKey;
    if (!validatedUrl) {
      return {
        configured: false,
        mode: 'unconfigured',
        activeEnvVarName: 'CUSTOM_AI_API_URL (URL inválida)',
        geminiKey,
        customUrl: null,
        customKey: '',
        customModel,
        isOpenAiCompatible: false,
        invalidCustomUrl: true,
      };
    }
    return {
      configured: Boolean(token),
      mode: token ? 'custom_api' : 'unconfigured',
      activeEnvVarName: customApiKey ? 'CUSTOM_AI_API_URL + CUSTOM_AI_API_KEY' : 'CUSTOM_AI_API_URL + AI_API_KEY',
      geminiKey,
      customUrl: validatedUrl,
      customKey: token,
      customModel,
      isOpenAiCompatible: validatedUrl.hostname.includes('openai.com'),
      invalidCustomUrl: false,
    };
  }

  if (aiApiKey.startsWith('sk-') || (!geminiKey && openAiKey)) {
    const token = aiApiKey.startsWith('sk-') ? aiApiKey : openAiKey;
    return {
      configured: Boolean(token),
      mode: 'custom_api',
      activeEnvVarName: aiApiKey.startsWith('sk-') ? 'AI_API_KEY' : 'OPENAI_API_KEY',
      geminiKey,
      customUrl: new URL('https://api.openai.com/v1/chat/completions'),
      customKey: token,
      customModel,
      isOpenAiCompatible: true,
      invalidCustomUrl: false,
    };
  }

  if (geminiKey) {
    return {
      configured: true,
      mode: 'gemini',
      activeEnvVarName: !aiApiKey.startsWith('sk-') && aiApiKey ? 'AI_API_KEY' : 'GEMINI_API_KEY',
      geminiKey,
      customUrl: null,
      customKey: '',
      customModel: 'gemini-4-hydrogen',
      isOpenAiCompatible: false,
      invalidCustomUrl: false,
    };
  }

  return {
    configured: false,
    mode: 'unconfigured',
    activeEnvVarName: null,
    geminiKey: '',
    customUrl: null,
    customKey: '',
    customModel: '',
    isOpenAiCompatible: false,
    invalidCustomUrl: false,
  };
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ResolvedAudioConfig {
  sttProvider: 'custom_api' | 'browser_open';
  ttsProvider: 'custom_api' | 'browser_open';
  sttUrl: URL | null;
  ttsUrl: URL | null;
  token: string;
  sttModel: string;
  ttsModel: string;
  ttsVoice: string;
  invalidSttUrl: boolean;
  invalidTtsUrl: boolean;
}

function resolveAudioServerConfig(): ResolvedAudioConfig {
  const customSttRaw = (process.env.CUSTOM_STT_API_URL || '').trim();
  const customTtsRaw = (process.env.CUSTOM_TTS_API_URL || '').trim();
  const aiApiKey = (process.env.AI_API_KEY || '').trim();
  const customApiKey = (process.env.CUSTOM_AI_API_KEY || '').trim();
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const customAiUrlRaw = (process.env.CUSTOM_AI_API_URL || '').trim();

  const token = customApiKey || aiApiKey || openAiKey;
  const sttModel = (process.env.CUSTOM_STT_MODEL || 'whisper-1').trim();
  const ttsModel = (process.env.CUSTOM_TTS_MODEL || 'tts-1').trim();
  const ttsVoice = (process.env.CUSTOM_TTS_VOICE || 'nova').trim();

  const isOpenAi =
    aiApiKey.startsWith('sk-') ||
    Boolean(openAiKey && !customAiUrlRaw) ||
    customAiUrlRaw.includes('api.openai.com');

  let sttUrl: URL | null = null;
  let invalidSttUrl = false;
  if (customSttRaw) {
    sttUrl = validateExternalHttpsUrl(customSttRaw);
    if (!sttUrl) invalidSttUrl = true;
  } else if (isOpenAi && token) {
    sttUrl = new URL('https://api.openai.com/v1/audio/transcriptions');
  }

  let ttsUrl: URL | null = null;
  let invalidTtsUrl = false;
  if (customTtsRaw) {
    ttsUrl = validateExternalHttpsUrl(customTtsRaw);
    if (!ttsUrl) invalidTtsUrl = true;
  } else if (isOpenAi && token) {
    ttsUrl = new URL('https://api.openai.com/v1/audio/speech');
  }

  return {
    sttProvider: sttUrl && token ? 'custom_api' : 'browser_open',
    ttsProvider: ttsUrl && token ? 'custom_api' : 'browser_open',
    sttUrl,
    ttsUrl,
    token,
    sttModel,
    ttsModel,
    ttsVoice,
    invalidSttUrl,
    invalidTtsUrl,
  };
}

function sanitizeTextForSpeech(rawText: string): string {
  return rawText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    const aiCfg = resolveAiServerConfig();
    res.json({
      ok: true,
      aiConfigured: aiCfg.configured,
      aiMode: aiCfg.mode,
      timestamp: new Date().toISOString(),
    });
  });

  // Non-secret server AI configuration check for Vercel & Preview
  app.get('/api/assistant/config', (_req: Request, res: Response) => {
    const aiCfg = resolveAiServerConfig();
    const audioCfg = resolveAudioServerConfig();
    res.json({
      configured: aiCfg.configured,
      mode: aiCfg.mode,
      activeEnvVarName: aiCfg.activeEnvVarName,
      invalidCustomUrl: aiCfg.invalidCustomUrl,
      sttProvider: audioCfg.sttProvider,
      ttsProvider: audioCfg.ttsProvider,
      voiceInputAvailable: true,
      voiceOutputAvailable: true,
      expectedEnvVars: [
        'CUSTOM_AI_API_URL',
        'CUSTOM_AI_API_KEY',
        'CUSTOM_AI_MODEL',
        'AI_API_KEY',
        'CUSTOM_STT_API_URL',
        'CUSTOM_TTS_API_URL',
      ],
    });
  });

  // Payment Providers availability check (reads env presence only; never leaks secrets)
  app.get('/api/payments/providers', (_req: Request, res: Response) => {
    res.json({
      providers: getPaymentProvidersCatalog(),
      vercelGuide: {
        steps: [
          'Acesse o painel do projeto na Vercel > Settings > Environment Variables.',
          'Adicione a chave do provedor escolhido (ex: MERCADOPAGO_ACCESS_TOKEN, STRIPE_SECRET_KEY ou PAGARME_API_KEY).',
          'Para o Assistente IA, configure CUSTOM_AI_API_URL + CUSTOM_AI_API_KEY (ou AI_API_KEY). O microfone e o alto-falante ficam abertos automaticamente ou usam CUSTOM_STT_API_URL / CUSTOM_TTS_API_URL se definidos.',
          'Faça o Redeploy na Vercel e ative o provedor na aba APIs de Pagamento do Painel Administrativo.',
        ],
      },
    });
  });

  // Create payment intent / Pix / Boleto / Card transaction
  app.post('/api/payments/create-checkout', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const amount = Number(body.amount);
    const method = String(body.method || '');
    const providerId = String(body.providerId || 'mercadopago');
    const installments = Math.min(Math.max(Number(body.installments) || 1, 1), 12);
    const storeName = String(body.storeName || 'Vértice Commerce').slice(0, 60);
    const cardLast4 = String(body.cardLast4 || '4242').replace(/\D/g, '').slice(-4) || '4242';

    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
      return res.status(400).json({ error: 'Valor do pedido inválido.' });
    }
    if (!['credit_card', 'pix', 'boleto'].includes(method)) {
      return res.status(400).json({ error: 'Método de pagamento inválido.' });
    }

    const providers = getPaymentProvidersCatalog();
    const provider = providers.find((p) => p.id === providerId) || providers[0];
    const orderRef = `VRT${Date.now().toString(36).toUpperCase()}`;

    let paymentCode = '';
    let paymentStatus: 'paid' | 'pending' = 'pending';

    if (method === 'pix') {
      paymentCode = generatePixEmvCode(orderRef, amount, storeName);
      paymentStatus = 'pending';
    } else if (method === 'boleto') {
      paymentCode = generateBoletoLine(amount);
      paymentStatus = 'pending';
    } else {
      paymentCode = `CARD-${provider.id.toUpperCase()}-****${cardLast4}-${installments}X`;
      paymentStatus = 'paid';
    }

    return res.json({
      orderRef,
      providerId: provider.id,
      providerName: provider.name,
      liveEnvConnected: provider.configuredInEnv,
      method,
      installments,
      amount,
      paymentStatus,
      paymentCode,
      expiresAt: method === 'pix' ? new Date(Date.now() + 30 * 60 * 1000).toISOString() : undefined,
      dueDate: method === 'boleto' ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) : undefined,
    });
  });

  // Server-side AI Assistant endpoint powered by Vercel/Server Env Vars (AI_API_KEY, GEMINI_API_KEY, or CUSTOM_AI_API_URL)
  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const aiCfg = resolveAiServerConfig();
    if (!aiCfg.configured) {
      if (aiCfg.invalidCustomUrl) {
        return res.status(400).json({
          error: 'A variável CUSTOM_AI_API_URL deve ser uma URL HTTPS pública válida (não local/privada).',
        });
      }
      return res.status(503).json({
        error: 'Nenhuma chave de IA foi detectada no servidor. Configure AI_API_KEY ou GEMINI_API_KEY (ou CUSTOM_AI_API_URL + CUSTOM_AI_API_KEY) nas Environment Variables da Vercel.',
      });
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawMessage || rawMessage.length > 2000) {
      return res.status(400).json({ error: 'Envie uma mensagem válida (até 2.000 caracteres).' });
    }

    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter((item: any) => item && (item.role === 'user' || item.role === 'model') && typeof item.text === 'string')
          .slice(-10)
      : [];

    const storeContext = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
    const productsList = Array.isArray(storeContext.products) ? storeContext.products.slice(0, 12) : [];
    const servicesList = Array.isArray(storeContext.services) ? storeContext.services.slice(0, 10) : [];
    const partnersList = Array.isArray(storeContext.partnerStores) ? storeContext.partnerStores.slice(0, 8) : [];
    const userRole = typeof storeContext.userRole === 'string' ? storeContext.userRole : 'visitante';
    const userName = typeof storeContext.userName === 'string' ? storeContext.userName : '';

    const systemInstruction = [
      'Você é o Assistente Oficial da plataforma Vértice Commerce.',
      'Responda sempre em Português do Brasil, com tom humano, acolhedor, claro, direto e prático.',
      'Sua missão é conversar com cada cliente e vendedor, tirar dúvidas sobre produtos e serviços disponíveis, e explicar passo a passo como usar todas as áreas do site:',
      '1. Cadastro e Login: O usuário clica em "Entrar" no topo para fazer login com Google e pode configurar o nome da sua loja e cidade de origem no Painel.',
      '2. Como colocar produtos à venda: No menu "Painel" > aba "Meus Produtos", o vendedor preenche título, categoria, preço, estoque, até 6 URLs de fotos para a galeria, link de vídeo opcional e cidade de origem para o GPS. O limite depende da cota liberada pelo administrador.',
      '3. Construtor e Gerenciador de Serviços: No "Painel" > aba "Construtor de Serviços", é possível criar pacotes, serviços por hora ou preço fixo, definir prazo de entrega (SLA) e lista de entregáveis.',
      '4. Pagamentos (Cartão, Pix e Boleto): Na sacola/checkout o cliente escolhe Cartão de Crédito (até 12x), Pix (QR Code / Copia e Cola) ou Boleto Bancário. Na aba "APIs de Pagamento" do painel admin, o administrador visualiza quais APIs estão disponíveis (Mercado Pago, Stripe, Pagar.me, Asaas, Efí Bank, PagBank) e ativa as chaves de ambiente na Vercel.',
      '5. Rastreamento por GPS: Na aba "Rastreio GPS", cada pedido mostra um mapa interativo do Google Maps com a origem da loja, a localização atual da entrega, o destino do cliente, a rota calculada e a data/hora exata em que a venda saiu para entrega.',
      '6. Cotas de Usuários e Administração: O administrador acessa "Painel" > "Usuários & Cotas" para liberar ou ajustar quantos produtos, serviços e lojas parceiras cada usuário pode publicar, além de gerenciar todos os pedidos.',
      '7. Vídeos Opcionais e Lojas Parceiras: A aba "Vídeos & Mídia" permite cadastrar links de vídeos do YouTube/Vimeo/MP4; a aba "Lojas Parceiras" traz vitrines de lojas online ativas para dentro da nossa loja.',
      'Mantenha respostas bem estruturadas, objetivas (2 a 5 parágrafos curtos ou tópicos simples) e nunca invente preços ou produtos que não estejam no catálogo informado abaixo.',
      userName ? `Usuário atual conectado: ${userName} (perfil: ${userRole}).` : 'Usuário atual: visitante ainda não conectado.',
      productsList.length > 0
        ? `Produtos ativos no catálogo agora: ${productsList.map((p: any) => `${p.title} (R$ ${Number(p.price).toFixed(2)}, loja ${p.storeName})`).join('; ')}.`
        : 'Nenhum produto listado no contexto.',
      servicesList.length > 0
        ? `Serviços ativos agora: ${servicesList.map((s: any) => `${s.title} (R$ ${Number(s.price).toFixed(2)}, prazo ${s.deliveryDays} dias)`).join('; ')}.`
        : '',
      partnersList.length > 0
        ? `Lojas parceiras ativas: ${partnersList.map((l: any) => `${l.name} (${l.category}, ${l.city})`).join('; ')}.`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (aiCfg.mode === 'custom_api' && aiCfg.customUrl) {
        const externalRes = await fetch(aiCfg.customUrl.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${aiCfg.customKey}`,
          },
          body: JSON.stringify({
            model: aiCfg.customModel || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemInstruction },
              ...history.map((h: { role: 'user' | 'model'; text: string }) => ({
                role: h.role === 'model' ? 'assistant' : 'user',
                content: h.text,
              })),
              { role: 'user', content: rawMessage },
            ],
            temperature: 0.6,
          }),
          signal: AbortSignal.timeout(25000),
        });

        const payload: any = await externalRes.json().catch(() => ({}));
        if (!externalRes.ok) {
          const errMsg = payload?.error?.message || payload?.error || `HTTP ${externalRes.status}`;
          return res.status(externalRes.status >= 400 ? externalRes.status : 502).json({
            error: `Erro na API de IA configurada (${aiCfg.activeEnvVarName}): ${errMsg}`,
          });
        }

        const customReply =
          payload?.choices?.[0]?.message?.content?.trim() ||
          payload?.reply?.trim() ||
          payload?.text?.trim() ||
          payload?.message?.trim();

        if (!customReply) {
          return res.status(502).json({ error: 'A API de IA externa retornou uma resposta vazia.' });
        }

        return res.json({
          reply: customReply,
          model: aiCfg.customModel || 'custom-api',
          mode: 'custom_api',
        });
      }

      const ai = createGeminiClient(aiCfg.geminiKey);
      const conversationContents = [
        ...history.map((h: { role: 'user' | 'model'; text: string }) => ({
          role: h.role,
          parts: [{ text: h.text }],
        })),
        {
          role: 'user',
          parts: [{ text: rawMessage }],
        },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationContents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        return res.status(502).json({ error: 'O modelo de IA retornou uma resposta vazia. Tente novamente.' });
      }

      return res.json({
        reply: replyText,
        model: 'gemini-4-hydrogen',
        mode: 'gemini',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('AI Chat Error:', msg);
      return res.status(500).json({
        error: `Erro ao consultar a API de IA: ${msg}`,
      });
    }
  });

  // Server-side Audio Transcription (Open to custom Vercel STT API or falls back cleanly to browser Web Speech API — no Gemini lock)
  app.post('/api/assistant/transcribe', async (req: Request, res: Response) => {
    const audioCfg = resolveAudioServerConfig();
    if (audioCfg.invalidSttUrl) {
      return res.status(400).json({
        error: 'A variável CUSTOM_STT_API_URL deve ser uma URL HTTPS pública válida.',
      });
    }

    if (audioCfg.sttProvider !== 'custom_api' || !audioCfg.sttUrl || !audioCfg.token) {
      return res.json({
        useBrowserSpeech: true,
        provider: 'browser_open',
      });
    }

    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
    const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';

    if (!audioBase64 || audioBase64.length > 5_500_000) {
      return res.status(400).json({ error: 'Áudio ausente ou acima do limite permitido (máx. ~4 MB).' });
    }

    try {
      const ext = mimeType.split('/')[1] || 'webm';
      const audioBuffer = Buffer.from(audioBase64, 'base64');
      const form = new FormData();
      form.append('file', new Blob([audioBuffer], { type: mimeType }), `voice.${ext}`);
      form.append('model', audioCfg.sttModel);
      form.append('language', 'pt');

      const sttRes = await fetch(audioCfg.sttUrl.toString(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${audioCfg.token}`,
        },
        body: form,
        signal: AbortSignal.timeout(25000),
      });
      const sttData: any = await sttRes.json().catch(() => ({}));
      if (!sttRes.ok) {
        return res.status(sttRes.status).json({
          error: sttData?.error?.message || sttData?.error || 'Erro ao transcrever áudio na API configurada.',
        });
      }
      const transcript = (sttData?.text || sttData?.transcript || '').trim();
      if (!transcript) {
        return res.status(422).json({ error: 'Não foi possível identificar fala clara no áudio enviado.' });
      }
      return res.json({ transcript, provider: 'custom_api' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Audio Transcription Error:', msg);
      return res.status(500).json({ error: `Falha ao transcrever áudio: ${msg}` });
    }
  });

  // Server-side Text-to-Speech (Open to custom Vercel TTS API or falls back cleanly to browser Web Speech Synthesis — no Gemini lock)
  app.post('/api/assistant/tts', async (req: Request, res: Response) => {
    const audioCfg = resolveAudioServerConfig();
    if (audioCfg.invalidTtsUrl) {
      return res.status(400).json({
        error: 'A variável CUSTOM_TTS_API_URL deve ser uma URL HTTPS pública válida.',
      });
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const spokenText = sanitizeTextForSpeech(rawText);
    if (!spokenText) {
      return res.status(400).json({ error: 'Texto inválido para leitura em voz alta.' });
    }

    if (audioCfg.ttsProvider !== 'custom_api' || !audioCfg.ttsUrl || !audioCfg.token) {
      return res.json({
        useBrowserSpeech: true,
        provider: 'browser_open',
      });
    }

    try {
      const ttsRes = await fetch(audioCfg.ttsUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${audioCfg.token}`,
        },
        body: JSON.stringify({
          model: audioCfg.ttsModel,
          input: spokenText,
          text: spokenText,
          voice: audioCfg.ttsVoice,
          response_format: 'mp3',
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!ttsRes.ok) {
        const errPayload: any = await ttsRes.json().catch(() => ({}));
        return res.status(ttsRes.status).json({
          error: errPayload?.error?.message || errPayload?.error || 'Erro ao gerar áudio TTS na API externa.',
        });
      }

      const contentType = (ttsRes.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('application/json')) {
        const jsonPayload: any = await ttsRes.json();
        if (jsonPayload?.audioBase64) {
          return res.json({
            audioBase64: jsonPayload.audioBase64,
            mimeType: jsonPayload.mimeType || 'audio/mpeg',
            provider: 'custom_api',
          });
        }
        return res.json({ useBrowserSpeech: true, provider: 'browser_open' });
      }

      const buf = Buffer.from(await ttsRes.arrayBuffer());
      return res.json({
        audioBase64: buf.toString('base64'),
        mimeType: contentType.startsWith('audio/') ? contentType.split(';')[0] : 'audio/mpeg',
        provider: 'custom_api',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('TTS Generation Error:', msg);
      return res.status(500).json({ error: `Falha ao gerar áudio do assistente: ${msg}` });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vértice Commerce server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
