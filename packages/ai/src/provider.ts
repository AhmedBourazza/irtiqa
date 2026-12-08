/**
 * `LlmProvider` — abstraction du modèle (Spec §5). La clé n'existe QUE côté API (jamais dans l'app).
 * - `GeminiProvider` : API REST Generative Language (AI Studio) via `fetch`, sortie JSON imposée.
 *   Écart documenté : pas de SDK `@google/genai` (espace disque / dépendances), même contrat HTTP.
 * - `StubProvider` : bouchon déterministe pour la CI et les tests (aucun appel réseau).
 * Journaux : modèle, version de prompt, tokens, latence, codes d'erreur — JAMAIS le contenu.
 */
export interface LlmRequest {
  promptVersion: string;
  system: string;
  user: string;
  /** Température basse par défaut : formulations stables. */
  temperature?: number;
}

export interface LlmResponse {
  json: unknown;
  model: string;
  tokens: { input: number; output: number };
  latencyMs: number;
}

export class LlmError extends Error {
  constructor(
    readonly status: number,
    readonly code: 'rate_limited' | 'upstream' | 'invalid_json' | 'timeout',
  ) {
    super(`llm ${code} (${status})`);
  }
}

export interface LlmProvider {
  readonly model: string;
  generateJson(req: LlmRequest): Promise<LlmResponse>;
}

export interface LlmLogEntry {
  promptVersion: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  error?: string;
}

export class GeminiProvider implements LlmProvider {
  constructor(
    private readonly apiKey: string,
    readonly model = 'gemini-3.5-flash',
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 20_000,
  ) {
    if (!apiKey) throw new Error('GeminiProvider: clé absente');
  }

  async generateJson(req: LlmRequest): Promise<LlmResponse> {
    const t0 = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    let res: Response;
    try {
      res = await this.fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [{ role: 'user', parts: [{ text: req.user }] }],
          generationConfig: { temperature: req.temperature ?? 0.4, responseMimeType: 'application/json' },
        }),
        signal: ctrl.signal,
      });
    } catch {
      throw new LlmError(504, 'timeout');
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 429) throw new LlmError(429, 'rate_limited');
    if (!res.ok) throw new LlmError(res.status, 'upstream');
    const body = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new LlmError(502, 'invalid_json');
    }
    return {
      json,
      model: this.model,
      tokens: { input: body.usageMetadata?.promptTokenCount ?? 0, output: body.usageMetadata?.candidatesTokenCount ?? 0 },
      latencyMs: Date.now() - t0,
    };
  }
}

/** Bouchon : renvoie `responses` dans l'ordre (une fonction peut lever une LlmError pour simuler 429 / panne). */
export class StubProvider implements LlmProvider {
  readonly model = 'stub';
  readonly calls: LlmRequest[] = [];
  private i = 0;
  constructor(private readonly responses: Array<unknown | ((req: LlmRequest) => unknown)>) {}

  async generateJson(req: LlmRequest): Promise<LlmResponse> {
    this.calls.push(req);
    const r = this.responses[Math.min(this.i++, this.responses.length - 1)];
    const json = typeof r === 'function' ? (r as (q: LlmRequest) => unknown)(req) : r;
    return { json, model: this.model, tokens: { input: 0, output: 0 }, latencyMs: 0 };
  }
}

/** Nouvel essai avec délai croissant sur 429 / 5xx / délai dépassé (jamais sur JSON invalide). */
export async function withRetry<T>(fn: () => Promise<T>, opts: { retries?: number; baseMs?: number; sleep?: (ms: number) => Promise<void> } = {}): Promise<T> {
  const retries = opts.retries ?? 3;
  const base = opts.baseMs ?? 500;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const retriable = e instanceof LlmError && (e.code === 'rate_limited' || e.code === 'timeout' || e.status >= 500) && e.code !== 'invalid_json';
      if (!retriable || attempt >= retries) throw e;
      await sleep(base * 2 ** attempt);
    }
  }
}
