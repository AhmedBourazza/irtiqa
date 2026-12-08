import { describe, expect, it } from 'vitest';
import {
  MAX_PUSH_BATCH,
  OutboxRejectedError,
  TABLE_CONDITIONS,
  assertOutboxTable,
  canSyncTable,
  chunk,
  compactOutbox,
  conditionOf,
  mergeLww,
  mergeRemoteRows,
  partitionPushable,
  type OutboxEntry,
  type SyncContext,
} from '../src';

const C0_TABLES = Object.entries(TABLE_CONDITIONS).filter(([, c]) => c === 'C0').map(([t]) => t);

const entry = (table: string, row_pk: string, created_at: string): OutboxEntry => ({
  id: `${table}-${row_pk}-${created_at}`,
  table,
  row_pk,
  op: 'upsert',
  payload: {},
  created_at,
  attempts: 0,
});

describe('outbox : refus de toute table C0', () => {
  it.each(C0_TABLES)('refuse la table C0 « %s »', (table) => {
    expect(() => assertOutboxTable(table)).toThrow(OutboxRejectedError);
  });

  it('refuse une table inconnue (C0 par défaut)', () => {
    expect(conditionOf('table_inconnue')).toBe('C0');
    expect(() => assertOutboxTable('table_inconnue')).toThrow(/C0/);
  });

  it('refuse les tables serveur C3 non poussables', () => {
    expect(() => assertOutboxTable('entitlements')).toThrow(OutboxRejectedError);
    expect(() => assertOutboxTable('deletion_jobs')).toThrow(OutboxRejectedError);
  });

  it('accepte C1, C2 et la copie de preuve des consentements', () => {
    for (const t of ['profiles', 'app_settings', 'prayer_settings', 'practice_profiles', 'consents']) {
      expect(() => assertOutboxTable(t)).not.toThrow();
    }
  });

  it('les tables de luttes sont bien C0', () => {
    expect(conditionOf('struggles')).toBe('C0');
    expect(conditionOf('struggle_relapses')).toBe('C0');
    expect(conditionOf('checkins')).toBe('C0');
  });
});

describe('conditions C1 / C2', () => {
  const full: SyncContext = { hasAccount: true, isLocalOnlyMinor: false, syncReligiousConsent: true };

  it('sans compte : rien ne part', () => {
    expect(canSyncTable('profiles', { ...full, hasAccount: false })).toBe(false);
  });
  it('mineur sous le seuil : rien ne part', () => {
    expect(canSyncTable('profiles', { ...full, isLocalOnlyMinor: true })).toBe(false);
  });
  it('C1 avec compte, C2 seulement avec sync_religious (cas 1.13)', () => {
    const noConsent = { ...full, syncReligiousConsent: false };
    expect(canSyncTable('profiles', noConsent)).toBe(true);
    expect(canSyncTable('practice_profiles', noConsent)).toBe(false);
    expect(canSyncTable('practice_profiles', full)).toBe(true);
  });
  it('C0 et C3 non poussables jamais', () => {
    expect(canSyncTable('struggles', full)).toBe(false);
    expect(canSyncTable('entitlements', full)).toBe(false);
    expect(canSyncTable('consents', full)).toBe(true);
  });
  it('partitionPushable garde en attente les lignes C2 sans consentement', () => {
    const entries = [entry('profiles', 'u', '2026-01-01T00:00:00Z'), entry('practice_profiles', 'u', '2026-01-01T00:00:01Z')];
    const r = partitionPushable(entries, { ...full, syncReligiousConsent: false });
    expect(r.pushable.map((e) => e.table)).toEqual(['profiles']);
    expect(r.held.map((e) => e.table)).toEqual(['practice_profiles']);
  });
});

describe('lots et compaction', () => {
  it('découpe en lots de 500 maximum (501 → 500 + 1)', () => {
    const items = Array.from({ length: 501 }, (_, i) => i);
    const batches = chunk(items);
    expect(MAX_PUSH_BATCH).toBe(500);
    expect(batches.map((b) => b.length)).toEqual([500, 1]);
    expect(chunk([], 10)).toEqual([]);
    expect(() => chunk(items, 0)).toThrow(RangeError);
  });

  it('ne garde que la dernière écriture par ligne, dans l\'ordre chronologique', () => {
    const r = compactOutbox([
      entry('profiles', 'a', '2026-01-01T00:00:02Z'),
      entry('profiles', 'a', '2026-01-01T00:00:01Z'),
      entry('app_settings', 'a', '2026-01-01T00:00:00Z'),
      entry('profiles', 'a', '2026-01-01T00:00:03Z'),
      entry('prayer_settings', 'a', '2026-01-01T00:00:03Z'),
    ]);
    expect(r.map((e) => `${e.table}@${e.created_at.slice(-3, -1)}`)).toEqual(['app_settings@00', 'profiles@03', 'prayer_settings@03']);
  });
});

describe('fusion last-write-wins', () => {
  const older = { id: 'x', v: 'old', updated_at: '2026-01-01T00:00:00Z' };
  const newer = { id: 'x', v: 'new', updated_at: '2026-01-02T00:00:00Z' };

  it('la version la plus récente gagne, dans les deux sens', () => {
    expect(mergeLww(older, newer)).toBe(newer);
    expect(mergeLww(newer, older)).toBe(newer);
  });
  it('égalité → la locale est conservée', () => {
    const same = { ...older, v: 'remote' };
    expect(mergeLww(older, same)).toBe(older);
  });
  it('absence d\'un côté', () => {
    expect(mergeLww(null, newer)).toBe(newer);
    expect(mergeLww(older, undefined)).toBe(older);
    expect(mergeLww(null, null)).toBeNull();
  });
  it('mergeRemoteRows ne renvoie que les lignes distantes gagnantes', () => {
    const local = [older, { id: 'y', v: 'local', updated_at: '2026-03-01T00:00:00Z' }];
    const remote = [newer, { id: 'y', v: 'remote', updated_at: '2026-02-01T00:00:00Z' }, { id: 'z', v: 'new', updated_at: '2026-01-01T00:00:00Z' }];
    expect(mergeRemoteRows(local, remote, (r) => r.id).map((r) => `${r.id}:${r.v}`)).toEqual(['x:new', 'z:new']);
  });
});
