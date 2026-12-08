/**
 * Jours « locaux » (minuit local de l'appareil). Clé de jour = YYYY-MM-DD dans le fuseau donné
 * (fuseau IANA facultatif ; sinon fuseau du processus). Compatible changement d'heure.
 */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date, timeZone?: string): DayKey {
  if (!timeZone) return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parseDayKey(key: DayKey): { y: number; m: number; d: number } {
  const [y, m, d] = key.split('-').map(Number);
  return { y: y!, m: m!, d: d! };
}

/** Minuit local du jour (fuseau du processus). */
export function dayStart(key: DayKey): Date {
  const { y, m, d } = parseDayKey(key);
  return new Date(y, m - 1, d);
}

/** Décale une clé de jour de n jours (calendaire, sans effet du changement d'heure). */
export function addDays(key: DayKey, n: number): DayKey {
  const { y, m, d } = parseDayKey(key);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Nombre de jours calendaires entre deux clés (b − a). */
export function diffDays(a: DayKey, b: DayKey): number {
  const pa = parseDayKey(a);
  const pb = parseDayKey(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000);
}

/** Jour de la semaine d'une clé (0 = dimanche … 5 = vendredi). */
export function weekday(key: DayKey): number {
  const { y, m, d } = parseDayKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function lastNDays(end: DayKey, n: number): DayKey[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
}
