import { useColorScheme } from 'react-native';
import { palettes, type Palette } from '@irtiqa/content';
import { isRtl } from '@irtiqa/i18n';
import { useApp } from '../state/store';

export interface Theme {
  c: Palette;
  dark: boolean;
  scale: number;
  rtl: boolean;
  /**
   * Rubik partout (latin + arabe, formes arrondies, ton décontracté) : regular / medium / bold (libellés),
   * display (titres), heavy (gros chiffres). quran : Amiri (texte coranique uniquement).
   */
  font: { regular: string; medium: string; bold: string; display: string; displayItalic: string; heavy: string; quran: string };
  locale: 'ar' | 'fr' | 'en';
}

/** M11-F3 / F4 : thème clair / sombre / auto, taille du texte (80 à 200 %), polices par écriture. */
export function useTheme(): Theme {
  const system = useColorScheme();
  const { theme, textScale } = useApp((s) => s.settings);
  const locale = useApp((s) => s.profile?.locale ?? 'fr');
  const dark = theme === 'auto' ? system === 'dark' : theme === 'dark';
  return {
    c: palettes[dark ? 'dark' : 'light'],
    dark,
    scale: textScale,
    rtl: isRtl(locale),
    locale,
    font: {
      regular: 'Rubik_400Regular',
      medium: 'Rubik_500Medium',
      bold: 'Rubik_600SemiBold',
      display: 'Rubik_700Bold',
      displayItalic: 'Rubik_500Medium',
      heavy: 'Rubik_800ExtraBold',
      quran: 'Amiri_400Regular',
    },
  };
}
