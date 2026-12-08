/**
 * Sens de lecture (arabe = RTL) appliqué IMMÉDIATEMENT, sans redémarrage.
 * - Web : l'attribut `dir` du document inverse déjà les rangées (flex) → rien à faire de plus.
 * - Natif : on n'active pas le RTL système (I18nManager exige un redémarrage et donnait un affichage
 *   incohérent) ; l'app inverse elle-même les rangées et l'alignement du texte.
 *   Si un ancien réglage RTL système est encore actif (avant redémarrage), on compense.
 */
import { I18nManager, Platform, type TextStyle, type ViewStyle } from 'react-native';

/** La plateforme inverse-t-elle déjà les rangées ? */
const platformFlips = (rtl: boolean): boolean => (Platform.OS === 'web' ? rtl : I18nManager.isRTL);

/** Sens d'une rangée « début → fin » selon la langue. */
export function rowDir(rtl: boolean): ViewStyle['flexDirection'] {
  return rtl !== platformFlips(rtl) ? 'row-reverse' : 'row';
}

/** Alignement « début de ligne » du texte. */
export function textStart(rtl: boolean): TextStyle['textAlign'] {
  if (Platform.OS !== 'web' && I18nManager.isRTL) return 'auto'; // état transitoire : alignement naturel
  return rtl ? 'right' : 'left';
}

/** Alignement « fin » d'une colonne (ex. heure à droite en FR, à gauche en AR). */
export function crossEnd(rtl: boolean): ViewStyle['alignItems'] {
  return rtl !== platformFlips(rtl) ? 'flex-start' : 'flex-end';
}
export function crossStart(rtl: boolean): ViewStyle['alignItems'] {
  return rtl !== platformFlips(rtl) ? 'flex-end' : 'flex-start';
}

/**
 * Isole une suite de chiffres (« 3 / 5 », « 12:40 ») pour qu'elle garde son ordre dans une phrase arabe
 * (sinon l'algorithme bidi affiche « 5 / 3 »). Sans effet hors arabe.
 */
export function isolateNumbers(s: string, rtl: boolean): string {
  if (!rtl) return s;
  return s.replace(/\d+(?:[.,:]\d+)?(?:\s*[/·×x-]\s*\d+(?:[.,:]\d+)?)+/g, (m) => `⁦${m}⁩`);
}
