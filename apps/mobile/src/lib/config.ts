/**
 * Configuration : URLs publiques (jamais de secret dans l'app — la clé IA reste côté API).
 * Config distante T-02 (E22) avec repli embarqué ; version minimale → S31.
 */
import Constants from 'expo-constants';
import { compareVersions, EMBEDDED_REMOTE_CONFIG, parseRemoteConfig, type RemoteConfig } from '@irtiqa/contracts';
import { kv } from './kv';

export const API_URL: string | null = process.env.EXPO_PUBLIC_API_URL ?? null;
export const SUPABASE_URL: string | null = process.env.EXPO_PUBLIC_SUPABASE_URL ?? null;
export const SUPABASE_ANON_KEY: string | null = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? null;
const CONFIG_URL: string | null = process.env.EXPO_PUBLIC_CONFIG_URL ?? (SUPABASE_URL ? `${SUPABASE_URL}/storage/v1/object/public/config/remote.json` : null);
const PACKS_URL: string | null = process.env.EXPO_PUBLIC_PACKS_URL ?? (SUPABASE_URL ? `${SUPABASE_URL}/storage/v1/object/public/ai-packs` : null);
export { PACKS_URL };

export const APP_VERSION: string = Constants.expoConfig?.version ?? '0.1.0';

export function cachedRemoteConfig(): RemoteConfig {
  const raw = kv.get('remoteConfig');
  return raw ? parseRemoteConfig(JSON.parse(raw)).config : EMBEDDED_REMOTE_CONFIG;
}

/** Récupère la config distante (5 s max) ; toute erreur → dernière config connue ou valeurs embarquées. */
export async function refreshRemoteConfig(fetchImpl: typeof fetch = fetch): Promise<{ config: RemoteConfig; source: 'remote' | 'cache' | 'embedded' }> {
  if (CONFIG_URL) {
    try {
      const res = await fetchImpl(CONFIG_URL, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const parsed = parseRemoteConfig(await res.json());
        if (parsed.source === 'remote') {
          kv.set('remoteConfig', JSON.stringify(parsed.config));
          return { config: parsed.config, source: 'remote' };
        }
      }
    } catch {
      /* hors ligne */
    }
  }
  const raw = kv.get('remoteConfig');
  return raw ? { config: cachedRemoteConfig(), source: 'cache' } : { config: EMBEDDED_REMOTE_CONFIG, source: 'embedded' };
}

export const mustUpdate = (c: RemoteConfig, version = APP_VERSION): boolean => compareVersions(version, c.min_app_version) < 0;
