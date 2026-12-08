import { describe, expect, it } from 'vitest';
import { FAQ, ENCOURAGEMENTS, WORD_OF_DAY, STRUGGLE_MESSAGES } from '../src';

const EMOJI = /\p{Extended_Pictographic}/gu;

describe('FAQ jeunes', () => {
  it('les 7 questions demandées, dans les 3 langues', () => {
    expect(FAQ.map((f) => f.id)).toEqual(['doubts', 'mocked', 'fajr', 'music', 'late', 'ramadan', 'ashamed']);
    for (const f of FAQ) for (const l of ['fr', 'en', 'ar'] as const) {
      expect(f.q[l].length).toBeGreaterThan(5);
      expect(f.a[l].length).toBeGreaterThan(80);
    }
  });
});

describe('ton « pote bienveillant »', () => {
  it('au plus 1 emoji par message embarqué', () => {
    const all = [...ENCOURAGEMENTS, ...WORD_OF_DAY, ...Object.values(STRUGGLE_MESSAGES)].flatMap((m) => Object.values(m));
    for (const s of all) expect((s.match(EMOJI) ?? []).length, s).toBeLessThanOrEqual(1);
  });
});
