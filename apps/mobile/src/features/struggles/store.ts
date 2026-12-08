/**
 * MOD-07 « Mes défis » — module SCELLÉ (C0, Architecture §4.1, plan R-4) :
 * - données uniquement dans le stockage local chiffré (préfixe `m4.`), jamais dans l'outbox ;
 * - AUCUN import de la synchronisation, de l'analytics, de l'IA ou du réseau (règle dependency-cruiser MOD-07) ;
 * - verrou par PIN (empreinte salée) ou biométrie ; aperçu masqué dans le sélecteur d'apps (S13 / S14).
 */
import { create } from 'zustand';
import * as Crypto from 'expo-crypto';
import {
  checkinStreak,
  cumulativeCount,
  dayKey,
  distressReached,
  pinLockoutMs,
  relapse as coreRelapse,
  streakDays,
  tierFor,
  undoRelapse as coreUndo,
  validateStart,
  toggleTask as coreToggleTask,
  type Checkin,
  type LabelMode,
  type Program,
  type ProgramPlan,
  type ProgramTask,
  type CheckinKind,
  type Relapse,
  type Struggle,
  type StruggleType,
} from '@irtiqa/core';
import { kv } from '../../lib/kv';
import { now } from '../../lib/time';

interface LockState {
  pinHash: string | null;
  salt: string | null;
  failed: number;
  lockedUntil: number;
}

export interface M4State {
  hydrated: boolean;
  unlocked: boolean;
  struggles: Struggle[];
  relapses: Relapse[];
  checkins: Checkin[];
  programs: Program[];
  lock: LockState;
}

const KEYS = ['struggles', 'relapses', 'checkins', 'programs', 'lock'] as const;
const EMPTY = { struggles: [] as Struggle[], relapses: [] as Relapse[], checkins: [] as Checkin[], programs: [] as Program[], lock: { pinHash: null, salt: null, failed: 0, lockedUntil: 0 } as LockState };

export const useM4 = create<M4State>(() => ({ hydrated: false, unlocked: false, ...EMPTY }));

export function hydrateM4(): void {
  const patch: Partial<M4State> = {};
  for (const k of KEYS) {
    const raw = kv.get(`m4.${k}`);
    if (raw) (patch as Record<string, unknown>)[k] = JSON.parse(raw);
  }
  useM4.setState({ ...patch, hydrated: true, unlocked: !(patch.lock as LockState | undefined)?.pinHash });
}

useM4.subscribe((s, prev) => {
  if (!s.hydrated) return;
  for (const k of KEYS) if (s[k] !== prev[k]) kv.set(`m4.${k}`, JSON.stringify(s[k]));
});

const set = useM4.setState;
const get = useM4.getState;
const localId = () => Crypto.randomUUID();
const hash = (salt: string, pin: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

// --------------------------------------------------------------------------- verrou (M4-F5)
export async function setPin(pin: string | null): Promise<void> {
  if (pin === null) {
    set({ lock: { ...EMPTY.lock }, unlocked: true });
    return;
  }
  if (!/^\d{4,6}$/.test(pin)) throw new Error('pin');
  const salt = localId();
  set({ lock: { pinHash: await hash(salt, pin), salt, failed: 0, lockedUntil: 0 }, unlocked: true });
}

export async function unlockWithPin(pin: string): Promise<{ ok: boolean; waitMs: number }> {
  const { lock } = get();
  const t = Date.now();
  if (!lock.pinHash || !lock.salt) {
    set({ unlocked: true });
    return { ok: true, waitMs: 0 };
  }
  if (lock.lockedUntil > t) return { ok: false, waitMs: lock.lockedUntil - t };
  if ((await hash(lock.salt, pin)) === lock.pinHash) {
    set({ unlocked: true, lock: { ...lock, failed: 0, lockedUntil: 0 } });
    return { ok: true, waitMs: 0 };
  }
  const failed = lock.failed + 1;
  const wait = pinLockoutMs(failed);
  set({ lock: { ...lock, failed, lockedUntil: t + wait } });
  return { ok: false, waitMs: wait };
}

export const lockM4 = (): void => set({ unlocked: !get().lock.pinHash });
export const unlockWithBiometrics = (): void => set({ unlocked: true });

// --------------------------------------------------------------------------- luttes (M4-F1 à F8)
export function addStruggle(input: { type: StruggleType; label: string | null; startedAt: string; ruleText?: string | null }): Struggle | null {
  const today = dayKey(now());
  if (!validateStart(input.startedAt, today)) return null;
  const s: Struggle = {
    id: localId(),
    type: input.type,
    label: input.label?.trim() || null,
    started_at: input.startedAt,
    record_days: 0,
    cumulative_count: 0,
    rule_text: input.ruleText ?? null,
    tier: tierFor(0),
    lock_enabled: !!get().lock.pinHash,
    active: true,
    created_at: now().toISOString(),
  };
  set((st) => ({ struggles: [...st.struggles, s] }));
  return s;
}

export function streakOf(s: Struggle): number {
  return streakDays(s, get().relapses.filter((r) => r.struggle_id === s.id), now());
}

/** M4-F3 : compteur à 0, record conservé, annulation possible 10 min. */
export function declareRelapse(id: string): { relapse: Relapse; record: number } | null {
  const st = get();
  const s = st.struggles.find((x) => x.id === id);
  if (!s) return null;
  const r = coreRelapse(s, st.relapses.filter((x) => x.struggle_id === id), now(), localId());
  set((cur) => ({ struggles: cur.struggles.map((x) => (x.id === id ? r.struggle : x)), relapses: [...cur.relapses, r.relapse] }));
  return { relapse: r.relapse, record: r.struggle.record_days };
}

export function undoRelapse(relapseId: string): boolean {
  const r = get().relapses.find((x) => x.id === relapseId);
  if (!r) return false;
  const u = coreUndo(r, now());
  if (!u) return false;
  set((cur) => ({ relapses: cur.relapses.map((x) => (x.id === relapseId ? u : x)) }));
  return true;
}

export function addCheckin(struggleId: string, kind: CheckinKind, value: string): { distress: boolean } {
  const c: Checkin = { id: localId(), struggle_id: struggleId, day: dayKey(now()), kind, value };
  const checkins = [...get().checkins.filter((x) => !(x.struggle_id === struggleId && x.day === c.day && x.kind === kind && kind !== 'prayed_despite_pressure')), c];
  set({ checkins });
  return { distress: distressReached(checkins.filter((x) => x.struggle_id === struggleId)) };
}

export function checkinStats(struggleId: string): { streak: number; cumulative: number } {
  const cs = get().checkins.filter((x) => x.struggle_id === struggleId);
  return { streak: checkinStreak(cs, dayKey(now())), cumulative: cumulativeCount(cs) };
}

/** Désactivation : « garder mes données » ou « tout effacer » (M4-F1). */
export function deactivate(id: string, wipe: boolean): void {
  if (wipe) {
    set((cur) => ({
      struggles: cur.struggles.filter((x) => x.id !== id),
      relapses: cur.relapses.filter((x) => x.struggle_id !== id),
      checkins: cur.checkins.filter((x) => x.struggle_id !== id),
      programs: cur.programs.filter((x) => x.struggle_id !== id),
    }));
  } else {
    set((cur) => ({ struggles: cur.struggles.map((x) => (x.id === id ? { ...x, active: false } : x)) }));
  }
}

// --------------------------------------------------------------------------- programme « Rester clean »
export function programOf(struggleId: string): Program | null {
  return get().programs.find((p) => p.struggle_id === struggleId) ?? null;
}

export function startProgram(struggleId: string, plan: ProgramPlan, baselinePerWeek: number): Program {
  const prev = programOf(struggleId);
  const p: Program = {
    struggle_id: struggleId,
    plan,
    baseline_per_week: Math.max(0, Math.min(50, Math.round(baselinePerWeek))),
    started_at: dayKey(now()),
    tasks_done: prev?.tasks_done ?? [],
    wins: prev?.wins ?? 0,
    label_mode: prev?.label_mode ?? 'discreet',
  };
  set((cur) => ({ programs: [...cur.programs.filter((x) => x.struggle_id !== struggleId), p] }));
  return p;
}

function patchProgram(struggleId: string, f: (p: Program) => Program): void {
  set((cur) => ({ programs: cur.programs.map((x) => (x.struggle_id === struggleId ? f(x) : x)) }));
}

export const toggleProgramTask = (struggleId: string, task: ProgramTask): void => patchProgram(struggleId, (p) => coreToggleTask(p, task));
export const addWin = (struggleId: string): void => patchProgram(struggleId, (p) => ({ ...p, wins: p.wins + 1 }));
export const setLabelMode = (struggleId: string, mode: LabelMode): void => patchProgram(struggleId, (p) => ({ ...p, label_mode: mode }));

/** Jours locaux des écarts déclarés (non annulés) pour un défi. */
export function occurrenceDays(struggleId: string): string[] {
  return get().relapses.filter((r) => r.struggle_id === struggleId && !r.undone_at).map((r) => dayKey(new Date(r.occurred_at)));
}

export const hasActiveStruggle = (): boolean => get().struggles.some((s) => s.active);

export function wipeM4(): void {
  for (const k of KEYS) kv.remove(`m4.${k}`);
  set({ ...EMPTY, unlocked: true });
}
