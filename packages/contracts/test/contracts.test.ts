import { describe, expect, it } from 'vitest';
import { EMBEDDED_REMOTE_CONFIG, ProblemSchema, SyncPushBatchSchema, compareVersions, parseRemoteConfig } from '../src';

describe('contrats', () => {
  it('config distante invalide → valeurs embarquées', () => {
    expect(parseRemoteConfig({ foo: 1 }).source).toBe('embedded');
    expect(parseRemoteConfig(null).config).toEqual(EMBEDDED_REMOTE_CONFIG);
    expect(parseRemoteConfig(EMBEDDED_REMOTE_CONFIG).source).toBe('remote');
  });

  it('compare les versions', () => {
    expect(compareVersions('0.1.0', '0.1.0')).toBe(0);
    expect(compareVersions('0.2.0', '0.10.0')).toBe(-1);
    expect(compareVersions('1.0', '0.9.9')).toBe(1);
  });

  it('un lot sync_push de 501 lignes est refusé par le schéma', () => {
    const row = { table: 'profiles', op: 'upsert' as const, row: {} };
    expect(SyncPushBatchSchema.safeParse(Array(500).fill(row)).success).toBe(true);
    expect(SyncPushBatchSchema.safeParse(Array(501).fill(row)).success).toBe(false);
  });

  it('problem+json exige un code stable', () => {
    expect(ProblemSchema.safeParse({ type: 'about:blank', title: 'x', status: 401, code: 'UNAUTHORIZED' }).success).toBe(true);
    expect(ProblemSchema.safeParse({ type: 'about:blank', title: 'x', status: 401, code: 'NOPE' }).success).toBe(false);
  });
});
