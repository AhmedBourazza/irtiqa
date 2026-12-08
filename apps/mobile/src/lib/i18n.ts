import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';
import * as Localization from 'expo-localization';
import { isRtl, pickDefaultLocale, resources, type SupportedLocale } from '@irtiqa/i18n';

export function systemLocale(): SupportedLocale {
  return pickDefaultLocale(Localization.getLocales().map((l) => l.languageCode));
}

let started = false;
export function initI18n(locale: SupportedLocale): void {
  if (!started) {
    void i18n.use(initReactI18next).init({ resources, lng: locale, fallbackLng: 'en', interpolation: { escapeValue: false }, returnNull: false });
    started = true;
  } else if (i18n.language !== locale) {
    void i18n.changeLanguage(locale);
  }
  applyDirection(locale);
}

/**
 * Arabe : interface en miroir (RTL), appliquée tout de suite.
 * Web : attribut `dir`. Natif : le RTL système est désactivé ; l'app inverse elle-même (voir ui/direction.ts).
 */
export function applyDirection(locale: string): void {
  const rtl = isRtl(locale);
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = locale;
    }
  } else if (I18nManager.isRTL) {
    // Ancienne version : RTL système forcé → on le retire (effectif au prochain lancement, compensé d'ici là).
    I18nManager.allowRTL(false);
    I18nManager.forceRTL(false);
  }
}

export default i18n;
