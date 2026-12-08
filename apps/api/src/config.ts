export interface ApiConfig {
  port: number;
  env: string;
  sha: string;
  version: string;
  databaseUrl: string;
  /** Supabase : secret JWT HS256 (projets historiques) ou URL JWKS (clés asymétriques). */
  jwtSecret?: string;
  jwksUrl?: string;
  jwtIssuer?: string;
  /** Poivre du hachage des identifiants supprimés (deletion_jobs). Secret Manager en staging / prod. */
  deletionPepper: string;
  rateLimitPerMinute: number;
  /** IA (Phase 8) — clé AI Studio : API uniquement, JAMAIS dans l'app ; absente → bouchon (modèles validés). */
  geminiApiKey?: string;
  geminiModel: string;
  /** Interrupteurs distants par défaut (la table ai_switches peut les couper à chaud). */
  m14Enabled: boolean;
  assistantEnabled: boolean;
  /** E36 / E42 : jeton OIDC (Cloud Scheduler / Pub/Sub). JWKS Google + audience ; en local : secret HS256 de test. */
  internalJwksUrl?: string;
  internalAudience?: string;
  internalJwtSecret?: string;
  internalAllowedEmails: string[];
  /** Stockage des packs M14 : Supabase Storage (URL + clé de service) sinon dossier local. */
  supabaseUrl?: string;
  supabaseServiceKey?: string;
  packDir: string;
  /** E32-E34 : fournisseur du Coran (Quran Foundation en prod ; API publique quran.com v4 en dev). */
  quranUpstream: string;
  /** Développement local uniquement (e2e web) : origines autorisées. Vide en staging / prod → CORS fermé. */
  corsOrigins: string[];
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL manquant');
  if (!env.SUPABASE_JWT_SECRET && !env.SUPABASE_JWKS_URL) {
    throw new Error('SUPABASE_JWT_SECRET ou SUPABASE_JWKS_URL requis');
  }
  const deletionPepper = env.DELETION_HASH_PEPPER;
  if (!deletionPepper) throw new Error('DELETION_HASH_PEPPER manquant');
  return {
    port: Number(env.PORT ?? 8080),
    env: env.APP_ENV ?? 'local',
    sha: env.GIT_SHA ?? 'dev',
    version: env.APP_VERSION ?? '0.1.0',
    databaseUrl,
    jwtSecret: env.SUPABASE_JWT_SECRET,
    jwksUrl: env.SUPABASE_JWKS_URL,
    jwtIssuer: env.SUPABASE_JWT_ISSUER,
    deletionPepper,
    rateLimitPerMinute: Number(env.RATE_LIMIT_PER_MINUTE ?? 60),
    geminiApiKey: env.GEMINI_API_KEY || undefined,
    geminiModel: env.GEMINI_MODEL ?? 'gemini-3.5-flash',
    m14Enabled: env.M14_ENABLED !== 'false',
    assistantEnabled: env.ASSISTANT_ENABLED !== 'false',
    internalJwksUrl: env.INTERNAL_OIDC_JWKS_URL ?? (env.INTERNAL_OIDC_AUDIENCE ? 'https://www.googleapis.com/oauth2/v3/certs' : undefined),
    internalAudience: env.INTERNAL_OIDC_AUDIENCE,
    internalJwtSecret: env.INTERNAL_JWT_SECRET,
    internalAllowedEmails: (env.INTERNAL_ALLOWED_EMAILS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    supabaseUrl: env.SUPABASE_URL,
    supabaseServiceKey: env.SUPABASE_SERVICE_ROLE_KEY,
    packDir: env.PACK_DIR ?? '.packs',
    quranUpstream: env.QURAN_UPSTREAM ?? 'https://api.quran.com/api/v4',
    corsOrigins: (env.APP_ENV ?? 'local') === 'local' ? (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean) : [],
  };
}

export const API_CONFIG = Symbol('API_CONFIG');
export const SQL = Symbol('SQL');
