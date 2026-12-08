/**
 * Journal de gratitude (shukr) — stockage local uniquement (préfixe `shukr.`), jamais dans l'outbox ni envoyé.
 */
import { create } from 'zustand';
import { dayKey, gratitudeStreak, normalizeGratitude, upsertGratitude, type GratitudeEntry } from '@irtiqa/core';
import { kv } from '../../lib/kv';
import { now } from '../../lib/time';

interface GratitudeState {
  hydrated: boolean;
  entries: GratitudeEntry[];
}

export const useGratitude = create<GratitudeState>(() => ({ hydrated: false, entries: [] }));

export function hydrateGratitude(): void {
  const raw = kv.get('shukr.entries');
  useGratitude.setState({ hydrated: true, entries: raw ? (JSON.parse(raw) as GratitudeEntry[]) : [] });
}

useGratitude.subscribe((s, prev) => {
  if (s.hydrated && s.entries !== prev.entries) kv.set('shukr.entries', JSON.stringify(s.entries));
});

export function saveGratitude(items: readonly string[]): boolean {
  const n = normalizeGratitude(items);
  if (!n.ok) return false;
  useGratitude.setState((s) => ({ entries: upsertGratitude(s.entries, dayKey(now()), n.items, now()) }));
  return true;
}

export const currentGratitudeStreak = (): number => gratitudeStreak(useGratitude.getState().entries, dayKey(now()));

export function wipeGratitude(): void {
  useGratitude.setState({ entries: [] });
  kv.remove('shukr.entries');
}
