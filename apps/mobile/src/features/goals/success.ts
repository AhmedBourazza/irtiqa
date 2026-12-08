/** Réussite quotidienne par type d'objectif (stabilisation 12/14, hiérarchie Prière → Dhikr → Coran → Sunna). */
import { addDays, dayKey, quranSuccessByDay, type Goal } from '@irtiqa/core';
import { evaluations, useApp } from '../../state/store';
import { now } from '../../lib/time';

export function successByType(): Partial<Record<Goal['type'], Map<string, boolean>>> {
  const s = useApp.getState();
  const today = dayKey(now());
  const prayer = new Map<string, boolean>();
  for (const [d, e] of evaluations()) prayer.set(d, e.success === true);
  const dhikr = new Map<string, boolean>();
  for (let i = 0; i <= 14; i++) {
    const d = addDays(today, -i);
    const total = s.dhikrDays.filter((r) => r.day === d).reduce((a, r) => a + r.count, 0);
    const target = s.goals.find((g) => g.type === 'dhikr')?.target ?? 33;
    dhikr.set(d, total >= target);
  }
  const quran = s.reading ? quranSuccessByDay(s.reading, today) : new Map<string, boolean>();
  const sunna = new Map<string, boolean>();
  for (let i = 0; i <= 14; i++) {
    const d = addDays(today, -i);
    sunna.set(d, !!s.prayerDays[d]?.shaf_witr);
  }
  return { prayer, dhikr, quran, sunna };
}
