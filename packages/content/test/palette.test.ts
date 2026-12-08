import { describe, expect, it } from 'vitest';
import { CONTRAST_PAIRS, contrastRatio, palettes, relativeLuminance } from '../src/palette';

describe('M11-F4 : contrastes WCAG 2.1 AA de la palette', () => {
  for (const mode of ['light', 'dark'] as const) {
    it.each(CONTRAST_PAIRS)(`${mode} : %s sur %s ≥ %s:1`, (fg, bg, min) => {
      const ratio = contrastRatio(palettes[mode][fg], palettes[mode][bg]);
      expect(ratio, `${mode} ${fg}/${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(min);
    });
  }

  it('calcule les ratios de référence', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(() => relativeLuminance('red')).toThrow();
  });
});
