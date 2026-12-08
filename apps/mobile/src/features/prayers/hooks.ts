import { useEffect, useMemo, useState } from 'react';
import { computeDays, dayKey, type DayTimes } from '@irtiqa/core';
import { useApp } from '../../state/store';
import { now } from '../../lib/time';

/** Horloge partagée : rafraîchit l'écran toutes les 30 s (compte à rebours M2-F7). */
export function useNow(intervalMs = 30_000): Date {
  const [t, setT] = useState(now());
  useEffect(() => {
    const id = setInterval(() => setT(now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return t;
}

/** Horaires d'aujourd'hui et de demain (hors ligne), recalculés quand la ville, la méthode ou le jour changent. */
export function usePrayerDays(n = 2): { days: DayTimes[]; today: string; ready: boolean } {
  const ps = useApp((s) => s.prayerSettings);
  const t = useNow();
  const today = dayKey(t);
  const days = useMemo(
    () => (ps.lat === null || ps.lon === null ? [] : computeDays(today, n, { lat: ps.lat, lon: ps.lon, method: ps.method, asr: ps.asr, customAngles: ps.customAngles })),
    [ps.lat, ps.lon, ps.method, ps.asr, ps.customAngles, today, n],
  );
  return { days, today, ready: days.length > 0 };
}
