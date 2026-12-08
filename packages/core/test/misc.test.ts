import { describe, expect, it } from 'vitest';
import { DEFAULT_METHOD, changeLevel, defaultMethodFor, uuidv7 } from '../src';

describe('changeLevel (M1-F6) : historique conservé, événement LevelChanged', () => {
  const t1 = new Date('2026-12-08T10:00:00Z');
  const t2 = new Date('2026-12-08T10:05:00Z');

  it('première attribution depuis le questionnaire', () => {
    const r = changeLevel(null, 'intermediate', 'questionnaire', t1);
    expect(r.state.level_history).toEqual([{ level: 'intermediate', at: t1.toISOString(), source: 'questionnaire' }]);
    expect(r.event).toMatchObject({ type: 'LevelChanged', from: null, to: 'intermediate' });
  });

  it('« Ce n\'est pas moi » → Avancé : l\'historique contient les deux niveaux (cas 1.10)', () => {
    const first = changeLevel(null, 'beginner', 'questionnaire', t1).state;
    const r = changeLevel(first, 'advanced', 'manual', t2);
    expect(r.state.level).toBe('advanced');
    expect(r.state.level_history.map((h) => h.level)).toEqual(['beginner', 'advanced']);
    expect(r.event).toMatchObject({ from: 'beginner', to: 'advanced', source: 'manual' });
    expect(first.level_history).toHaveLength(1); // pas de mutation
  });

  it('même niveau → aucun événement', () => {
    const first = changeLevel(null, 'beginner', 'questionnaire', t1).state;
    const r = changeLevel(first, 'beginner', 'manual', t2);
    expect(r.event).toBeNull();
    expect(r.state).toBe(first);
  });
});

describe('table pays → méthode (provisoire)', () => {
  it('MWL par défaut, méthode du pays sinon, surcharge distante', () => {
    expect(defaultMethodFor(null)).toBe(DEFAULT_METHOD);
    expect(defaultMethodFor('ZZ')).toBe('MuslimWorldLeague');
    expect(defaultMethodFor('sa')).toBe('UmmAlQura');
    expect(defaultMethodFor('FR', { FR: 'Other' })).toBe('Other');
  });
});

describe('uuidv7', () => {
  const zeros = (n: number) => new Uint8Array(n);
  const ff = (n: number) => new Uint8Array(n).fill(0xff);

  it('format RFC 9562, version 7, variante 10xx', () => {
    const id = uuidv7(Date.UTC(2026, 11, 8), ff);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('triable par date', () => {
    const a = uuidv7(1_700_000_000_000, zeros);
    const b = uuidv7(1_700_000_000_001, zeros);
    expect(a < b).toBe(true);
  });

  it('refuse une source d\'aléa trop courte', () => {
    expect(() => uuidv7(0, () => new Uint8Array(3))).toThrow(RangeError);
  });
});
