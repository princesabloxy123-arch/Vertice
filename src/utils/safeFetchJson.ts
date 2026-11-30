export interface SafeJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorText: string | null;
}

export async function safeFetchJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeJsonResult<T>> {
  const response = await fetch(input, init);
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const rawText = await response.text();
  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.toLowerCase().startsWith('<!doctype') ||
    trimmed.toLowerCase().startsWith('<html');

  if (!contentType.includes('application/json') || looksLikeHtml) {
    return {
      ok: false,
      status: response.status,
      data: null,
      errorText: looksLikeHtml
        ? 'A rota /api retornou HTML em vez de JSON. Verifique se o backend ou o arquivo api/index.ts e vercel.json estão publicados na Vercel.'
        : trimmed.slice(0, 180) || `Resposta inesperada do servidor (HTTP ${response.status}).`,
    };
  }

  try {
    const parsed = trimmed ? (JSON.parse(trimmed) as T) : null;
    const apiError =
      parsed && typeof parsed === 'object' && 'error' in parsed
        ? String((parsed as { error?: unknown }).error || '')
        : '';

    return {
      ok: response.ok,
      status: response.status,
      data: parsed,
      errorText: response.ok ? null : apiError || `Erro HTTP ${response.status}.`,
    };
  } catch {
    return {
      ok: false,
      status: response.status,
      data: null,
      errorText: 'O servidor retornou uma resposta JSON inválida.',
    };
  }
}
