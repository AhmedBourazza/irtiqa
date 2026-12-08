import { dayStart, type DayKey } from '@irtiqa/core';
/** Index de jour stable (rotation du mot / hadith du jour, identique pour tous un jour donné). */
export const dayIndex = (d: DayKey): number => Math.floor(dayStart(d).getTime() / 86_400_000);
