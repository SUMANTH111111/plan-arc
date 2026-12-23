// Shared text AI helper with ordered provider fallback:
// 1) Groq (openai/gpt-oss-20b, reasoning_effort: 'low')
// 2) Google Gemini (gemini-3.5-flash-lite)
// 3) Cloudflare Workers AI (@cf/meta/llama-3.3-70b-instruct-fp8-fast)
//
// Switches on: missing key, rate limit (429), retired/bad model (400/404/410),
// auth error (401/403), server error (5xx), 10s timeout, network error, or invalid output/JSON.
// Never logs API keys, user IDs, names, phone numbers, or prompt/message contents.

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AttemptLog {
  provider: 'groq' | 'gemini' | 'cloudflare';
  model: string;
  ok: boolean;
  status?: number;
  reason?: string;
}

export interface TextAiResult<T> {
  ok: boolean;
  value: T | null;
  provider: 'groq' | 'gemini' | 'cloudflare' | null;
  model: string | null;
  attempts: AttemptLog[];
}

export interface TextAiOptions<T> {
  fnName: string;
  messages: ChatMessage[];
  jsonMode?: boolean;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  validate: (rawText: string) => T | null;
  fetchImpl?: typeof fetch;
  getEnv?: (key: string) => string | undefined;
}

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_CF_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function classifyHttpError(status: number): string {
  if (status === 429) return 'rate_limit';
  if (status === 410 || status === 404) return 'retired_or_missing_model';
  if (status === 401 || status === 403) return 'auth_error';
  if (status >= 500) return 'server_error';
  return 'http_error';
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isAbortError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      ((err as { name?: string }).name === 'AbortError' ||
        String((err as { message?: string }).message || '').toLowerCase().includes('abort'))
  );
}

export async function runTextAiWithFallback<T>(
  opts: TextAiOptions<T>
): Promise<TextAiResult<T>> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const getEnv = opts.getEnv ?? ((k: string) => Deno.env.get(k));
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const maxTokens = opts.maxTokens ?? 800;
  const temperature = opts.temperature ?? 0.3;
  const attempts: AttemptLog[] = [];

  const groqKey = getEnv('GROQ_API_KEY') ?? '';
  const groqModel = getEnv('GROQ_MODEL') || DEFAULT_GROQ_MODEL;

  const geminiKey = getEnv('GEMINI_API_KEY') ?? '';
  const geminiModel = getEnv('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL;

  const cfAccountId = getEnv('CLOUDFLARE_ACCOUNT_ID') ?? '';
  const cfToken = getEnv('CLOUDFLARE_API_TOKEN') ?? '';
  const cfModel = getEnv('CLOUDFLARE_TEXT_MODEL') || DEFAULT_CF_MODEL;

  // 1. Groq
  if (!groqKey) {
    attempts.push({ provider: 'groq', model: groqModel, ok: false, reason: 'missing_key' });
  } else {
    try {
      const payload: Record<string, unknown> = {
        model: groqModel,
        messages: opts.messages,
        temperature,
        max_completion_tokens: maxTokens,
      };
      // gpt-oss models support reasoning_effort; keep it low for fast, non-truncated replies.
      if (groqModel.includes('gpt-oss')) {
        payload.reasoning_effort = 'low';
      }
      if (opts.jsonMode) {
        payload.response_format = { type: 'json_object' };
      }

      const res = await fetchWithTimeout(
        fetchImpl,
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
        timeoutMs
      );

      if (!res.ok) {
        attempts.push({
          provider: 'groq',
          model: groqModel,
          ok: false,
          status: res.status,
          reason: classifyHttpError(res.status),
        });
      } else {
        const data = await res.json().catch(() => null);
        const raw = data?.choices?.[0]?.message?.content;
        const validated = typeof raw === 'string' && raw.trim() ? opts.validate(raw) : null;
        if (validated !== null) {
          attempts.push({ provider: 'groq', model: groqModel, ok: true, status: res.status });
          console.log(JSON.stringify({ fn: opts.fnName, answeredBy: 'groq', model: groqModel, attempts }));
          return { ok: true, value: validated, provider: 'groq', model: groqModel, attempts };
        }
        attempts.push({
          provider: 'groq',
          model: groqModel,
          ok: false,
          status: res.status,
          reason: 'invalid_output',
        });
      }
    } catch (err) {
      attempts.push({
        provider: 'groq',
        model: groqModel,
        ok: false,
        reason: isAbortError(err) ? 'timeout' : 'network_error',
      });
    }
  }

  // 2. Google Gemini
  if (!geminiKey) {
    attempts.push({ provider: 'gemini', model: geminiModel, ok: false, reason: 'missing_key' });
  } else {
    try {
      const systemMsgs = opts.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const contents = opts.messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      const generationConfig: Record<string, unknown> = {
        temperature,
        maxOutputTokens: maxTokens,
      };
      if (opts.jsonMode) {
        generationConfig.responseMimeType = 'application/json';
      }

      const body: Record<string, unknown> = { contents, generationConfig };
      if (systemMsgs) {
        body.systemInstruction = { parts: [{ text: systemMsgs }] };
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetchWithTimeout(
        fetchImpl,
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        timeoutMs
      );

      if (!res.ok) {
        attempts.push({
          provider: 'gemini',
          model: geminiModel,
          ok: false,
          status: res.status,
          reason: classifyHttpError(res.status),
        });
      } else {
        const data = await res.json().catch(() => null);
        const parts = data?.candidates?.[0]?.content?.parts;
        const raw = Array.isArray(parts)
          ? parts.map((p: { text?: string }) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
          : '';
        const validated = raw ? opts.validate(raw) : null;
        if (validated !== null) {
          attempts.push({ provider: 'gemini', model: geminiModel, ok: true, status: res.status });
          console.log(JSON.stringify({ fn: opts.fnName, answeredBy: 'gemini', model: geminiModel, attempts }));
          return { ok: true, value: validated, provider: 'gemini', model: geminiModel, attempts };
        }
        attempts.push({
          provider: 'gemini',
          model: geminiModel,
          ok: false,
          status: res.status,
          reason: 'invalid_output',
        });
      }
    } catch (err) {
      attempts.push({
        provider: 'gemini',
        model: geminiModel,
        ok: false,
        reason: isAbortError(err) ? 'timeout' : 'network_error',
      });
    }
  }

  // 3. Cloudflare Workers AI
  if (!cfAccountId || !cfToken) {
    attempts.push({ provider: 'cloudflare', model: cfModel, ok: false, reason: 'missing_key' });
  } else {
    try {
      const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/run/${cfModel}`;
      const res = await fetchWithTimeout(
        fetchImpl,
        url,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages: opts.messages,
            max_tokens: maxTokens,
            temperature,
          }),
        },
        timeoutMs
      );

      if (!res.ok) {
        attempts.push({
          provider: 'cloudflare',
          model: cfModel,
          ok: false,
          status: res.status,
          reason: classifyHttpError(res.status),
        });
      } else {
        const data = await res.json().catch(() => null);
        const raw =
          data?.result?.response ??
          data?.result?.choices?.[0]?.message?.content ??
          '';
        const validated = typeof raw === 'string' && raw.trim() ? opts.validate(raw) : null;
        if (validated !== null) {
          attempts.push({ provider: 'cloudflare', model: cfModel, ok: true, status: res.status });
          console.log(JSON.stringify({ fn: opts.fnName, answeredBy: 'cloudflare', model: cfModel, attempts }));
          return { ok: true, value: validated, provider: 'cloudflare', model: cfModel, attempts };
        }
        attempts.push({
          provider: 'cloudflare',
          model: cfModel,
          ok: false,
          status: res.status,
          reason: 'invalid_output',
        });
      }
    } catch (err) {
      attempts.push({
        provider: 'cloudflare',
        model: cfModel,
        ok: false,
        reason: isAbortError(err) ? 'timeout' : 'network_error',
      });
    }
  }

  console.log(JSON.stringify({ fn: opts.fnName, answeredBy: 'none', attempts }));
  return { ok: false, value: null, provider: null, model: null, attempts };
}
