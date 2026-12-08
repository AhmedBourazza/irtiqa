import { z } from 'zod';

/** Erreurs RFC 9457 (`application/problem+json`) avec un `code` stable traduit côté app (Spec §4). */
export const ProblemCodes = [
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'VALIDATION_FAILED',
  'RATE_LIMITED',
  'INTERNAL',
  'QURAN_UPSTREAM_UNAVAILABLE',
  'AI_QUOTA_EXCEEDED',
  'AI_AGE_RESTRICTED',
  'AI_DISABLED',
  'PREMIUM_REQUIRED',
] as const;
export type ProblemCode = (typeof ProblemCodes)[number];

export const ProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  code: z.enum(ProblemCodes),
  instance: z.string().optional(),
});
export type Problem = z.infer<typeof ProblemSchema>;
export const PROBLEM_CONTENT_TYPE = 'application/problem+json';

/** E44 — GET /health */
export const HealthSchema = z.object({
  status: z.literal('ok'),
  sha: z.string(),
  version: z.string(),
  env: z.string(),
});
export type Health = z.infer<typeof HealthSchema>;

export const LevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);
export const ConsentKindSchema = z.enum(['sync_religious', 'ai_personalization', 'analytics']);
export type ConsentKind = z.infer<typeof ConsentKindSchema>;
export const AccountModeSchema = z.enum(['LOCAL', 'LOCAL_ONLY_MINOR', 'ACCOUNT']);
export type AccountMode = z.infer<typeof AccountModeSchema>;
export const ThemeSchema = z.enum(['light', 'dark', 'auto']);
export const LocaleSchema = z.enum(['ar', 'fr', 'en']);
export type Locale = z.infer<typeof LocaleSchema>;
export const GenderSchema = z.enum(['brother', 'sister']).nullable();

export const ProfileRowSchema = z.object({
  user_id: z.string().uuid(),
  locale: LocaleSchema,
  birth_year: z.number().int(),
  gender: GenderSchema,
  country_code: z.string().length(2).nullable(),
  tone: z.string(),
  account_mode: AccountModeSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export const PracticeProfileRowSchema = z.object({
  user_id: z.string().uuid(),
  level: LevelSchema,
  step: z.number().int(),
  soft_start_prayers: z.array(z.number().int().min(0).max(4)),
  active_mode: z.enum(['none', 'travel', 'pause', 'exams']),
  mode_until: z.string().nullable(),
  questionnaire: z.record(z.string(), z.unknown()).nullable(),
  level_history: z.array(z.object({ level: LevelSchema, at: z.string(), source: z.string() })),
  updated_at: z.string(),
});

export const ConsentRowSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  kind: ConsentKindSchema,
  policy_version: z.string(),
  granted_at: z.string().nullable(),
  revoked_at: z.string().nullable(),
  updated_at: z.string().optional(),
});

/** E31 — GET /v1/account/export (données serveur ; l'export complet est assemblé sur l'appareil). */
export const AccountExportSchema = z.object({
  exported_at: z.string(),
  user: z.object({ id: z.string().uuid(), email: z.string().nullable(), created_at: z.string().nullable() }),
  profiles: z.array(z.record(z.string(), z.unknown())),
  practice_profiles: z.array(z.record(z.string(), z.unknown())),
  consents: z.array(z.record(z.string(), z.unknown())),
  app_settings: z.array(z.record(z.string(), z.unknown())),
  prayer_settings: z.array(z.record(z.string(), z.unknown())),
  prayer_days: z.array(z.record(z.string(), z.unknown())).default([]),
  dhikr_days: z.array(z.record(z.string(), z.unknown())).default([]),
  goals: z.array(z.record(z.string(), z.unknown())).default([]),
  adaptation_proposals: z.array(z.record(z.string(), z.unknown())).default([]),
  reading_progress: z.array(z.record(z.string(), z.unknown())).default([]),
  fasting_days: z.array(z.record(z.string(), z.unknown())).default([]),
  ai_usage: z.array(z.record(z.string(), z.unknown())).default([]),
});
export type AccountExport = z.infer<typeof AccountExportSchema>;

/** E30 — POST /v1/account/delete → 202 */
export const AccountDeleteResponseSchema = z.object({
  status: z.literal('accepted'),
  requested_at: z.string(),
});
export type AccountDeleteResponse = z.infer<typeof AccountDeleteResponseSchema>;

/** E10 — sync_push : une ligne de lot. */
export const SyncPushRowSchema = z.object({
  table: z.string(),
  op: z.enum(['upsert', 'delete']),
  row: z.record(z.string(), z.unknown()),
});
export const SyncPushBatchSchema = z.array(SyncPushRowSchema).max(500);

/** T-02 — `config/remote.json` (E22). */
export const RemoteConfigSchema = z.object({
  schema_version: z.literal(1),
  min_app_version: z.string(),
  features: z.object({
    m14_enabled: z.boolean(),
    m8_enabled: z.boolean(),
  }),
  control_group_rate: z.number().min(0).max(1),
  religious: z.object({
    status: z.enum(['provisional', 'validated']),
    start_of_time_minutes: z.number().int().positive(),
    method_by_country: z.record(z.string(), z.string()),
    consent_age_by_country: z.record(z.string(), z.number().int().min(13).max(16)),
  }),
});
export type RemoteConfig = z.infer<typeof RemoteConfigSchema>;

/** Valeurs embarquées : utilisées si la config distante est inaccessible (P5). */
export const EMBEDDED_REMOTE_CONFIG: RemoteConfig = {
  schema_version: 1,
  min_app_version: '0.1.0',
  features: { m14_enabled: false, m8_enabled: false },
  control_group_rate: 0.1,
  religious: {
    status: 'provisional',
    start_of_time_minutes: 30,
    method_by_country: {},
    consent_age_by_country: {},
  },
};

/** Compare deux versions semver simples (x.y.z). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** Parse une config distante ; renvoie les valeurs embarquées si elle est invalide. */
export function parseRemoteConfig(raw: unknown): { config: RemoteConfig; source: 'remote' | 'embedded' } {
  const r = RemoteConfigSchema.safeParse(raw);
  return r.success ? { config: r.data, source: 'remote' } : { config: EMBEDDED_REMOTE_CONFIG, source: 'embedded' };
}

// ---------------------------------------------------------------------------
// Phase 8 — assistant (E37 / E38) et packs M14 (E21)
// ---------------------------------------------------------------------------
export const AssistantRequestSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  locale: z.enum(['ar', 'fr', 'en']),
});
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;

export const AssistantQuotaSchema = z.object({
  premium: z.boolean(),
  trialRemaining: z.number().int().min(0),
  dayRemaining: z.number().int().min(0),
  monthRemaining: z.number().int().min(0),
  enabled: z.boolean(),
});
export type AssistantQuota = z.infer<typeof AssistantQuotaSchema>;

/** Événements SSE de E37, dans l'ordre : meta → (distress | answer → citations → disclaimer) → done. */
export const AssistantEventNames = ['meta', 'distress', 'answer', 'citations', 'disclaimer', 'done'] as const;

export const SegmentContentSchema = z.object({
  word_of_day: z.array(z.string()).min(1),
  encouragements: z.array(z.string()),
  proposals: z.record(z.string(), z.object({ title: z.string(), body: z.string() })),
  text_source: z.enum(['ai_pack', 'template']),
});
export const AiPackSchema = z.object({
  week: z.string().regex(/^\d{4}-W\d{2}$/),
  locale: z.enum(['ar', 'fr', 'en']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  model: z.string(),
  prompt_version: z.string(),
  segments: z.record(z.string(), SegmentContentSchema),
});
export type AiPack = z.infer<typeof AiPackSchema>;
