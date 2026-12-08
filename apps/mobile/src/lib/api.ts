/** Client de l'API Irtiqa (E30-E38). Erreurs RFC 9457 → code `ProblemCode`. */
import { API_URL } from './config';
import { accessToken } from './auth';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

async function call(path: string, init: RequestInit = {}, auth = true): Promise<Response> {
  if (!API_URL) throw new ApiError(0, 'NETWORK');
  const headers: Record<string, string> = { accept: 'application/json', ...(init.headers as Record<string, string>) };
  if (auth) {
    const t = await accessToken();
    if (!t) throw new ApiError(401, 'UNAUTHORIZED');
    headers.authorization = `Bearer ${t}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'NETWORK');
  }
  if (!res.ok) {
    let code = 'INTERNAL';
    try {
      code = ((await res.json()) as { code?: string }).code ?? code;
    } catch {
      /* corps non JSON */
    }
    throw new ApiError(res.status, code);
  }
  return res;
}

export const api = {
  translation: async (id: number, chapter: number) => (await call(`/v1/quran/translations/${id}/chapters/${chapter}`, {}, false)).json() as Promise<{ translations: { text: string }[] }>,
  audio: async (reciter: number, chapter: number) => (await call(`/v1/quran/audio/${reciter}/chapters/${chapter}`, {}, false)).json() as Promise<{ audio_file?: { audio_url: string } }>,
  quota: async () => (await call('/v1/assistant/quota')).json() as Promise<{ premium: boolean; trialRemaining: number; dayRemaining: number; monthRemaining: number; enabled: boolean }>,
  exportAccount: async () => (await call('/v1/account/export')).json(),
  deleteAccount: async () => (await call('/v1/account/delete', { method: 'POST' })).json(),
  /** E37 : flux SSE lu en entier (RN ne lit pas les flux de manière fiable), puis découpé en événements. */
  ask: async (question: string, locale: string) => {
    const res = await call('/v1/assistant/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, locale }) });
    const text = await res.text();
    return text
      .split('\n\n')
      .filter(Boolean)
      .map((b) => ({ event: /event: (\w+)/.exec(b)?.[1] ?? '', data: JSON.parse(/data: (.*)/.exec(b)?.[1] ?? 'null') as unknown }));
  },
};
