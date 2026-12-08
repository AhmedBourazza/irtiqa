import { describe, expect, it } from 'vitest';
import { GeminiProvider, LlmError } from '../src';

const fakeFetch = (status: number, body: unknown, capture?: { url?: string; init?: RequestInit }): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    if (capture) Object.assign(capture, { url, init });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;

describe('GeminiProvider (fetch simulé, aucun appel réseau)', () => {
  const ok = { candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 3 } };
  it('clé dans l\'en-tête, jamais dans l\'URL ; JSON imposé ; tokens remontés', async () => {
    const cap: { url?: string; init?: RequestInit } = {};
    const p = new GeminiProvider('test-key-not-a-secret', 'gemini-2.5-flash', fakeFetch(200, ok, cap));
    const r = await p.generateJson({ promptVersion: 'x/v1', system: 's', user: 'u' });
    expect(r.json).toEqual({ a: 1 });
    expect(r.tokens).toEqual({ input: 10, output: 3 });
    expect(cap.url).not.toContain('test-key');
    expect((cap.init!.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key-not-a-secret');
    expect(JSON.parse(cap.init!.body as string).generationConfig.responseMimeType).toBe('application/json');
  });
  it('429 → rate_limited ; 500 → upstream ; texte non JSON → invalid_json ; panne réseau → timeout ; sans clé → erreur', async () => {
    await expect(new GeminiProvider('k', 'm', fakeFetch(429, {})).generateJson({ promptVersion: 'v', system: '', user: '' })).rejects.toMatchObject({ code: 'rate_limited' });
    await expect(new GeminiProvider('k', 'm', fakeFetch(500, {})).generateJson({ promptVersion: 'v', system: '', user: '' })).rejects.toMatchObject({ code: 'upstream' });
    await expect(new GeminiProvider('k', 'm', fakeFetch(200, { candidates: [{ content: { parts: [{ text: 'pas du json' }] } }] })).generateJson({ promptVersion: 'v', system: '', user: '' })).rejects.toMatchObject({ code: 'invalid_json' });
    await expect(new GeminiProvider('k', 'm', fakeFetch(200, {})).generateJson({ promptVersion: 'v', system: '', user: '' })).rejects.toBeInstanceOf(LlmError);
    const broken = (async () => { throw new Error('net'); }) as unknown as typeof fetch;
    await expect(new GeminiProvider('k', 'm', broken).generateJson({ promptVersion: 'v', system: '', user: '' })).rejects.toMatchObject({ code: 'timeout' });
    expect(() => new GeminiProvider('')).toThrow();
  });
});
