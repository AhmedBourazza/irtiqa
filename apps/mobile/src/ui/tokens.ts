/**
 * Design tokens Irtiqa v2 — espacements (grille de 4), rayons, typographie, ombres, durées d'animation.
 * Les couleurs vivent dans `@irtiqa/content/palette` (contrastes testés) ; ici uniquement la géométrie et le rythme.
 */
import { Platform, type ViewStyle } from 'react-native';

export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24, x3: 32, x4: 40, x5: 56 } as const;

/** Marge latérale des écrans et largeur maximale de lecture (tablette / web). */
export const layout = { gutter: 20, maxWidth: 640, tabBarHeight: 64, tabBarInset: 12 } as const;

export const radius = { xs: 10, s: 14, m: 18, l: 24, xl: 32, pill: 999 } as const;

/** Échelle typographique (px à 100 %) ; multipliée par `th.scale` (réglage de taille du texte). */
export const type = {
  display: { size: 34, line: 1.1 },
  title: { size: 28, line: 1.15 },
  h1: { size: 22, line: 1.22 },
  h2: { size: 18, line: 1.3 },
  body: { size: 16, line: 1.45 },
  callout: { size: 15, line: 1.45 },
  small: { size: 13, line: 1.4 },
  eyebrow: { size: 13, line: 1.3 },
} as const;

export const duration = { fast: 140, base: 220, slow: 420, ring: 900 } as const;

/** Le pilote natif n'existe pas sur le web : on l'active seulement sur iOS / Android. */
export const nativeDriver = Platform.OS !== 'web';

export function shadow(level: 0 | 1 | 2 | 3, dark: boolean): ViewStyle {
  if (level === 0) return {};
  const o = dark ? [0, 0.35, 0.45, 0.55][level]! : [0, 0.06, 0.1, 0.16][level]!;
  const r = [0, 10, 18, 30][level]!;
  const y = [0, 3, 8, 14][level]!;
  return Platform.select<ViewStyle>({
    web: { boxShadow: `0px ${y}px ${r}px rgba(16, 38, 29, ${o})` } as ViewStyle,
    default: { shadowColor: '#10261D', shadowOpacity: o, shadowRadius: r / 2, shadowOffset: { width: 0, height: y / 2 }, elevation: level * 3 },
  })!;
}
