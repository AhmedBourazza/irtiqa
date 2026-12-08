import { describe, expect, it } from 'vitest';
import { addDays } from '../src/time/days';
import { PROGRAM_TASKS, cleanOn, nextTask, programStatus, stepCaps, toggleTask, type Program } from '../src/struggles/program';

const start = '2026-01-05';
const prog = (over: Partial<Program> = {}): Program => ({
  struggle_id: 's1', plan: 'stepdown', baseline_per_week: 5, started_at: start, tasks_done: [], wins: 0, label_mode: 'discreet', ...over,
});
const day = (n: number) => addDays(start, n);

describe('stepCaps', () => {
  it('arrêt direct → zéro tout de suite', () => expect(stepCaps('stop', 10)).toEqual([0]));
  it('7+/semaine → 4, 2, 1, 0', () => expect(stepCaps('stepdown', 9)).toEqual([4, 2, 1, 0]));
  it('3 à 6/semaine → 2, 1, 0 (dont « une par semaine » avant zéro)', () => expect(stepCaps('stepdown', 3)).toEqual([2, 1, 0]));
  it('1 à 2/semaine → 1, 0', () => expect(stepCaps('stepdown', 2)).toEqual([1, 0]));
  it('se termine toujours par 0', () => {
    for (const b of [0, 1, 2, 3, 6, 7, 20]) expect(stepCaps('stepdown', b).at(-1)).toBe(0);
  });
});

describe('programStatus', () => {
  it('semaine 1 : palier 0, limite 2, rien utilisé', () => {
    const s = programStatus(prog(), [], day(2));
    expect(s).toMatchObject({ phase: 0, cap: 2, used: 0, left: 2, onTrack: true, final: false, weekStart: start });
  });
  it('compte les écarts de la semaine en cours seulement', () => {
    const s = programStatus(prog(), [day(1), day(8)], day(9));
    expect(s.used).toBe(1);
    expect(s.weekStart).toBe(day(7));
  });
  it('2 semaines dans la limite → palier suivant (1 par semaine)', () => {
    const s = programStatus(prog(), [day(0), day(3), day(9)], day(14));
    expect(s.phase).toBe(1);
    expect(s.cap).toBe(1);
  });
  it('une semaine au-dessus remet le compte à zéro mais ne fait jamais reculer', () => {
    const occ = [day(0), day(7), day(8), day(9)]; // semaine 2 : 3 > 2
    const s = programStatus(prog(), occ, day(14));
    expect(s.phase).toBe(0);
    expect(s.okWeeks).toBe(0);
    const later = programStatus(prog(), [...occ, day(14)], day(28)); // semaines 3 et 4 OK
    expect(later.phase).toBe(1);
  });
  it('arrive à zéro (dernier palier) puis y reste', () => {
    const s = programStatus(prog(), [], day(7 * 10));
    expect(s.final).toBe(true);
    expect(s.cap).toBe(0);
  });
  it('au-dessus de la limite : left = 0, onTrack faux', () => {
    const s = programStatus(prog(), [day(1), day(2), day(3)], day(4));
    expect(s.left).toBe(0);
    expect(s.onTrack).toBe(false);
  });
  it('plan arrêt direct : final dès le départ', () => {
    expect(programStatus(prog({ plan: 'stop' }), [], day(0)).final).toBe(true);
  });
});

describe('tâches', () => {
  it('ordre : la première tâche est le désabonnement des comptes 18+', () => {
    expect(PROGRAM_TASKS[0]).toBe('unfollow');
    expect(nextTask(prog())).toBe('unfollow');
  });
  it('toggle ajoute puis retire', () => {
    const p = toggleTask(prog(), 'unfollow');
    expect(p.tasks_done).toEqual(['unfollow']);
    expect(nextTask(p)).toBe('feed');
    expect(toggleTask(p, 'unfollow').tasks_done).toEqual([]);
  });
  it('toutes faites → null', () => expect(nextTask(prog({ tasks_done: [...PROGRAM_TASKS] }))).toBeNull());
  it('jour clean', () => {
    expect(cleanOn([day(1)], day(1))).toBe(false);
    expect(cleanOn([day(1)], day(2))).toBe(true);
  });
});
