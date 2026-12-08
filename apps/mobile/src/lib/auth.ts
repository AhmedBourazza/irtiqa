/**
 * Compte facultatif (M11-F1) : Supabase Auth (OTP e-mail, Google, Apple) si l'URL et la clé publique sont configurées.
 * Aucun compte n'est créé automatiquement : en local sans Supabase, l'app fonctionne entièrement en mode local.
 * Développement uniquement : un jeton de TEST (signé avec le secret de test local de l'API) peut être injecté
 * sous `irtiqa:debug.session` pour les parcours Playwright de l'assistant.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { kv } from './kv';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: { getItem: (k) => kv.get(`auth.${k}`), setItem: (k, v) => kv.set(`auth.${k}`, v), removeItem: (k) => kv.remove(`auth.${k}`) } },
  });
  return client;
}

export async function accessToken(): Promise<string | null> {
  if (__DEV__) {
    const dbg = kv.get('debug.session');
    if (dbg) return dbg;
  }
  const s = supabase();
  if (!s) return null;
  const { data } = await s.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function currentEmail(): Promise<string | null> {
  const s = supabase();
  if (!s) return __DEV__ && kv.get('debug.session') ? 'test@irtiqa.test' : null;
  const { data } = await s.auth.getSession();
  return data.session?.user.email ?? null;
}

export async function sendOtp(email: string): Promise<{ ok: boolean; code?: string }> {
  const s = supabase();
  if (!s) return { ok: false, code: 'UNAVAILABLE' };
  const { error } = await s.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  return error ? { ok: false, code: error.status === 429 ? 'RATE_LIMITED' : 'EMAIL_INVALID' } : { ok: true };
}

export async function verifyOtp(email: string, token: string): Promise<{ ok: boolean }> {
  const s = supabase();
  if (!s) return { ok: false };
  const { error } = await s.auth.verifyOtp({ email, token, type: 'email' });
  return { ok: !error };
}

export async function signOut(): Promise<void> {
  kv.remove('debug.session');
  await supabase()?.auth.signOut();
}
