/**
 * T-01 — règles de synchronisation (Architecture §4.1).
 * C0 : jamais sur le serveur · C1 : compte + âge ≥ seuil · C2 : C1 + consentement `sync_religious` · C3 : serveur uniquement.
 */
export type SyncCondition = 'C0' | 'C1' | 'C2' | 'C3';

export const TABLE_CONDITIONS: Readonly<Record<string, SyncCondition>> = {
  // C0 — appareil uniquement
  struggles: 'C0',
  struggle_relapses: 'C0',
  checkins: 'C0',
  ai_conversations: 'C0',
  ai_messages: 'C0',
  notification_log: 'C0',
  ai_pack_cache: 'C0',
  onboarding_draft: 'C0',
  outbox: 'C0',
  // C1 — compte et âge ≥ seuil
  profiles: 'C1',
  app_settings: 'C1',
  prayer_settings: 'C1',
  // C2 — compte, âge ≥ seuil et consentement sync_religious
  practice_profiles: 'C2',
  prayer_days: 'C2',
  goals: 'C2',
  dhikr_days: 'C2',
  reading_progress: 'C2',
  adaptation_proposals: 'C2',
  fasting_days: 'C2',
  // C3 — serveur uniquement (consents : écrit en local, copie serveur de preuve)
  consents: 'C3',
  entitlements: 'C3',
  ai_usage: 'C3',
  deletion_jobs: 'C3',
};

/** Tables C3 dont l'appareil envoie une copie (preuve du consentement, art. 7 et 9). */
export const C3_PUSHABLE: ReadonlySet<string> = new Set(['consents']);

/** Taille maximale d'un lot `sync_push` (Spec §6). */
export const MAX_PUSH_BATCH = 500;

/** Table inconnue = C0 : refus par défaut. */
export function conditionOf(table: string): SyncCondition {
  return TABLE_CONDITIONS[table] ?? 'C0';
}

export interface SyncContext {
  hasAccount: boolean;
  isLocalOnlyMinor: boolean;
  syncReligiousConsent: boolean;
}

export function canSyncTable(table: string, ctx: SyncContext): boolean {
  if (!ctx.hasAccount || ctx.isLocalOnlyMinor) return false;
  const cond = conditionOf(table);
  switch (cond) {
    case 'C0':
      return false;
    case 'C1':
      return true;
    case 'C2':
      return ctx.syncReligiousConsent;
    case 'C3':
      return C3_PUSHABLE.has(table);
  }
}

export class OutboxRejectedError extends Error {
  constructor(public readonly table: string) {
    super(`Table "${table}" refusée par l'outbox (condition ${conditionOf(table)})`);
    this.name = 'OutboxRejectedError';
  }
}

/** L'outbox n'accepte que des tables C1, C2 ou C3 « poussables » : garde-fou contre l'envoi de données M4. */
export function assertOutboxTable(table: string): void {
  const cond = conditionOf(table);
  if (cond === 'C1' || cond === 'C2') return;
  if (cond === 'C3' && C3_PUSHABLE.has(table)) return;
  throw new OutboxRejectedError(table);
}

export type OutboxOp = 'upsert' | 'delete';

export interface OutboxEntry {
  id: string;
  table: string;
  row_pk: string;
  op: OutboxOp;
  payload: Record<string, unknown>;
  created_at: string;
  attempts: number;
}

/** Sépare les entrées envoyables maintenant de celles qui attendent (compte, consentement). */
export function partitionPushable(
  entries: readonly OutboxEntry[],
  ctx: SyncContext,
): { pushable: OutboxEntry[]; held: OutboxEntry[] } {
  const pushable: OutboxEntry[] = [];
  const held: OutboxEntry[] = [];
  for (const e of entries) {
    (canSyncTable(e.table, ctx) ? pushable : held).push(e);
  }
  return { pushable, held };
}

/**
 * Ne garde que la dernière écriture par (table, clé) : l'outbox est rejouée
 * de façon idempotente, inutile d'envoyer les états intermédiaires.
 */
export function compactOutbox(entries: readonly OutboxEntry[]): OutboxEntry[] {
  const last = new Map<string, OutboxEntry>();
  for (const e of entries) {
    const key = `${e.table}::${e.row_pk}`;
    const prev = last.get(key);
    if (!prev || prev.created_at <= e.created_at) last.set(key, e);
  }
  return [...last.values()].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
}

export function chunk<T>(items: readonly T[], size: number = MAX_PUSH_BATCH): T[][] {
  if (size <= 0) throw new RangeError('size must be > 0');
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export interface Versioned {
  updated_at: string;
}

/**
 * Résolution last-write-wins sur `updated_at` (Spec §3).
 * Égalité → la version locale est conservée (aucune écriture inutile).
 */
export function mergeLww<T extends Versioned>(local: T | null | undefined, remote: T | null | undefined): T | null {
  if (!local) return remote ?? null;
  if (!remote) return local;
  return Date.parse(remote.updated_at) > Date.parse(local.updated_at) ? remote : local;
}

/** Fusionne un lot distant dans les lignes locales ; renvoie les lignes à écrire localement. */
export function mergeRemoteRows<T extends Versioned>(
  local: readonly T[],
  remote: readonly T[],
  keyOf: (row: T) => string,
): T[] {
  const byKey = new Map(local.map((r) => [keyOf(r), r] as const));
  const toWrite: T[] = [];
  for (const r of remote) {
    const merged = mergeLww(byKey.get(keyOf(r)), r);
    if (merged === r) toWrite.push(r);
  }
  return toWrite;
}
