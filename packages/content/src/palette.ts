/**
 * Palette Irtiqa v4 (M11-F3) — jeune et vibrante : émeraude, menthe électrique, soleil, lavande,
 * teintes saturées par univers (prière, dhikr, Coran, objectifs). Mode sombre profond et vivant.
 * Contrastes WCAG 2.1 AA vérifiés automatiquement (test `palette.test.ts`, M11-F4).
 * Les couleurs « décoratives » (sage, gold, hairline) ne portent jamais de texte : elles ne sont pas dans CONTRAST_PAIRS.
 */
export interface Palette {
  background: string;
  surface: string;
  /** Surface secondaire pour varier les compositions. */
  surfaceAlt: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  /** Fond profond (carte « focus », sections immersives) et texte posé dessus. */
  deep: string;
  onDeep: string;
  accent: string;
  border: string;
  /** Séparateurs fins et contours de cartes (décoratif, non porteur d'information). */
  hairline: string;
  danger: string;
  dangerSoft: string;
  success: string;
  chip: string;
  onChip: string;
  /** Teintes décoratives (menthe, soleil). */
  sage: string;
  gold: string;
  /** Fonds pastel par univers ; le texte posé dessus est `text` / `textMuted`. */
  tintPrayer: string;
  tintDhikr: string;
  tintQuran: string;
  tintGoal: string;
}

export const palettes: Readonly<Record<'light' | 'dark', Palette>> = {
  light: {
    background: '#F7F4EE', // blanc chaud
    surface: '#FFFFFF',
    surfaceAlt: '#EFEAE0',
    text: '#15211B',
    textMuted: '#57625C',
    primary: '#0A7350', // émeraude
    onPrimary: '#FFFFFF',
    deep: '#0F3D2E',
    onDeep: '#F2FBF6',
    accent: '#8A5300', // ambre lisible
    border: '#8B8679',
    hairline: '#E8E2D6',
    danger: '#B23A33',
    dangerSoft: '#FBE4E1',
    success: '#156E47',
    chip: '#C6F4DC', // menthe très claire
    onChip: '#0B4A34',
    sage: '#34D399', // menthe
    gold: '#FFBE2E', // soleil
    tintPrayer: '#C6F4DC',
    tintDhikr: '#E0D7FF',
    tintQuran: '#FFE48F',
    tintGoal: '#FFD0B8',
  },
  dark: {
    background: '#0E1412',
    surface: '#171F1B',
    surfaceAlt: '#1F2A25',
    text: '#F1F5F2',
    textMuted: '#A9B6AE',
    primary: '#4CF0A8', // menthe vive
    onPrimary: '#062A1C',
    deep: '#123A2B',
    onDeep: '#EAF8F0',
    accent: '#FFCB5C',
    border: '#6E8177',
    hairline: '#26332D',
    danger: '#FF9F94',
    dangerSoft: '#3A1E1B',
    success: '#8FE0B5',
    chip: '#114A33',
    onChip: '#DDF5E8',
    sage: '#22B877',
    gold: '#FFC233',
    tintPrayer: '#0F4430',
    tintDhikr: '#2B2363',
    tintQuran: '#463808',
    tintGoal: '#4D2614',
  },
};

/** Paires texte / fond à vérifier : [premier plan, arrière-plan, ratio minimal]. */
export const CONTRAST_PAIRS: ReadonlyArray<[keyof Palette, keyof Palette, number]> = [
  ['text', 'background', 4.5],
  ['text', 'surface', 4.5],
  ['textMuted', 'background', 4.5],
  ['textMuted', 'surface', 4.5],
  ['onPrimary', 'primary', 4.5],
  ['primary', 'background', 4.5],
  ['primary', 'surface', 4.5],
  ['accent', 'background', 4.5],
  ['accent', 'surface', 4.5],
  ['danger', 'background', 4.5],
  ['danger', 'surface', 4.5],
  ['onChip', 'chip', 4.5],
  ['onDeep', 'deep', 4.5],
  ['text', 'surfaceAlt', 4.5],
  ['textMuted', 'surfaceAlt', 4.5],
  ['danger', 'dangerSoft', 4.5],
  ['success', 'surface', 4.5],
  ['success', 'chip', 4.5],
  ['primary', 'chip', 4.5],
  ['text', 'tintPrayer', 4.5],
  ['text', 'tintDhikr', 4.5],
  ['text', 'tintQuran', 4.5],
  ['text', 'tintGoal', 4.5],
  ['textMuted', 'tintPrayer', 4.5],
  ['textMuted', 'tintDhikr', 4.5],
  ['textMuted', 'tintQuran', 4.5],
  ['textMuted', 'tintGoal', 4.5],
  ['primary', 'tintPrayer', 4.5],
  // Composants d'interface (bordures de champs, contours) : 3:1 (WCAG 1.4.11)
  ['border', 'background', 3],
  ['border', 'surface', 3],
];

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Couleur invalide : ${hex}`);
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8) & 0xff;
  const b = n & 0xff;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
