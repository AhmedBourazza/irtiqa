/**
 * Badges — calculés et gardés sur le téléphone uniquement (préfixe `badges.`), jamais envoyés.
 * Les badges « défis » ne reçoivent de Mes défis que deux nombres anonymes (selectors.ts).
 */
import { create } from 'zustand';
import { QURAN_PAGES, computeDays, dayKey, newlyEarned, type BadgeId } from '@irtiqa/core';
import { kv } from '../../lib/kv';
import { now } from '../../lib/time';
import { useApp } from '../../state/store';
import { m4BadgeStats } from '../struggles/selectors';
import { currentGratitudeStreak } from '../gratitude/store';

export interface Unlocked {
  id: BadgeId;
  at: string;
}

interface BadgeState {
  hydrated: boolean;
  unlocked: Unlocked[];
  openDays: string[];
  earlyBird: boolean;
  /** badges débloqués à célébrer (confettis), dans l'ordre. */
  queue: BadgeId[];
}

const KEYS = ['unlocked', 'openDays', 'earlyBird'] as const;
export const useBadges = create<BadgeState>(() => ({ hydrated: false, unlocked: [], openDays: [], earlyBird: false, queue: [] }));

export function hydrateBadges(): void {
  const patch: Partial<BadgeState> = {};
  for (const k of KEYS) {
    const raw = kv.get(`badges.${k}`);
    if (raw) (patch as Record<string, unknown>)[k] = JSON.parse(raw);
  }
  useBadges.setState({ ...patch, hydrated: true });
}

useBadges.subscribe((s, prev) => {
  if (!s.hydrated) return;
  for (const k of KEYS) if (s[k] !== prev[k]) kv.set(`badges.${k}`, JSON.stringify(s[k]));
});

/** Ouverture de l'app : jour d'usage (badge « En feu ») et ouverture avant Fajr (« Lève-tôt »). */
export function recordAppOpen(): void {
  const t = now();
  const today = dayKey(t);
  const s = useBadges.getState();
  const openDays = s.openDays.includes(today) ? s.openDays : [...s.openDays.slice(-120), today];
  let earlyBird = s.earlyBird;
  if (!earlyBird) {
    const ps = useApp.getState().prayerSettings;
    if (ps.lat !== null && ps.lon !== null) {
      const fajr = computeDays(today, 1, { lat: ps.lat, lon: ps.lon, method: ps.method, asr: ps.asr, customAngles: ps.customAngles })[0]?.windows[0];
      if (fajr && t.getTime() < fajr.start.getTime()) earlyBird = true;
    }
  }
  if (openDays !== s.openDays || earlyBird !== s.earlyBird) useBadges.setState({ openDays, earlyBird });
}

/** Recalcule les badges ; les nouveaux sont ajoutés (jamais retirés) et mis en file pour la célébration. */
export function evaluateBadges(): BadgeId[] {
  const s = useBadges.getState();
  if (!s.hydrated) return [];
  const app = useApp.getState();
  const pages = new Set(Object.values(app.reading?.history ?? {}).flat());
  const m4 = m4BadgeStats();
  const fresh = newlyEarned(
    s.unlocked.map((u) => u.id),
    {
      today: dayKey(now()),
      prayerDays: app.prayerDays,
      quranPagesRead: pages.size,
      khatm: pages.size >= QURAN_PAGES,
      istighfarTotal: app.dhikrDays.filter((d) => d.formula === 'astaghfirullah').reduce((a, d) => a + d.count, 0),
      struggleBest: m4.best,
      comeback: m4.comeback,
      openDays: s.openDays,
      openedBeforeFajr: s.earlyBird,
      gratitudeStreak: currentGratitudeStreak(),
    },
  );
  if (fresh.length === 0) return [];
  const at = now().toISOString();
  useBadges.setState({ unlocked: [...s.unlocked, ...fresh.map((id) => ({ id, at }))], queue: [...s.queue, ...fresh] });
  return fresh;
}

export const dismissCelebration = (): void => useBadges.setState((s) => ({ queue: s.queue.slice(1) }));

export function wipeBadges(): void {
  useBadges.setState({ unlocked: [], openDays: [], earlyBird: false, queue: [] });
  for (const k of KEYS) kv.remove(`badges.${k}`);
}
