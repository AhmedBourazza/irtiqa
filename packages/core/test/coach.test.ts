import { describe, expect, it } from 'vitest';
import { coachMessage, isBuildingHabit, type CoachInput } from '../src/coach/coach';

const base: CoachInput = { level: 'beginner', q1: '0', doneToday: 0, totalToday: 5, doneYesterday: null, streak: 0, openNow: false };

describe('coach', () => {
  it('profil qui prie peu → rappel de la base (prière = minimum, habitude)', () => {
    expect(coachMessage(base)).toEqual({ key: 'basics' });
  });
  it('créneau ouvert → « commence par une seule »', () => {
    expect(coachMessage({ ...base, openNow: true })).toEqual({ key: 'startOne' });
  });
  it('hier sans prière → on recommence, sans reproche', () => {
    expect(coachMessage({ ...base, doneYesterday: 0 })).toEqual({ key: 'restart' });
    expect(coachMessage({ ...base, level: 'advanced', q1: '5', doneYesterday: 0 })).toEqual({ key: 'restart' });
  });
  it('première prière faite → encouragement', () => {
    expect(coachMessage({ ...base, doneToday: 1 })).toEqual({ key: 'firstToday' });
  });
  it('série ≥ 3 jours → l’habitude se construit', () => {
    expect(coachMessage({ ...base, streak: 4 })).toEqual({ key: 'habit', n: 4 });
  });
  it('les 5 faites → bravo', () => {
    expect(coachMessage({ ...base, doneToday: 5 })).toEqual({ key: 'allDone' });
  });
  it('pratiquant régulier sans souci → pas de message', () => {
    expect(coachMessage({ ...base, level: 'advanced', q1: '5', doneYesterday: 5 })).toBeNull();
  });
  it('isBuildingHabit', () => {
    expect(isBuildingHabit('intermediate', '1-2')).toBe(true);
    expect(isBuildingHabit('intermediate', '3-4')).toBe(false);
  });
});
