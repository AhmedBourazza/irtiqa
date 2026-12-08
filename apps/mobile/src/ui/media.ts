/**
 * Photographies embarquées (licence Unsplash : usage gratuit, commercial compris, sans attribution obligatoire ;
 * crédits tout de même listés dans `assets/images/CREDITS.md`). Redimensionnées à 1080 px, ~180 Ko chacune.
 * Chaque image a une fonction : ambiance du moment de prière, identité d'une section.
 */
import type { ImageSourcePropType } from 'react-native';
import type { PrayerName } from '@irtiqa/core';

export const PHOTOS = {
  /** Image principale de l'accueil (illustration : silhouette de dos, tasbih, croissant, mosquée la nuit). */
  homeNight: require('../../assets/images/home-night.jpg'),
  fajr: require('../../assets/images/fajr.jpg'),
  dhuhr: require('../../assets/images/dhuhr.jpg'),
  asr: require('../../assets/images/asr.jpg'),
  maghrib: require('../../assets/images/maghrib.jpg'),
  isha: require('../../assets/images/isha.jpg'),
  makkahArch: require('../../assets/images/makkah-arch.jpg'),
  kaaba: require('../../assets/images/kaaba.jpg'),
  quran: require('../../assets/images/quran.jpg'),
  quranWindow: require('../../assets/images/quran-window.jpg'),
  tasbih: require('../../assets/images/tasbih.jpg'),
  pathFlowers: require('../../assets/images/path-flowers.jpg'),
  forestPath: require('../../assets/images/forest-path.jpg'),
  domeCeiling: require('../../assets/images/dome-ceiling.jpg'),
  mountainTrail: require('../../assets/images/mountain-trail.jpg'),
  archMinaret: require('../../assets/images/arch-minaret.jpg'),
  archesLight: require('../../assets/images/arches-light.jpg'),
  nightMinaret: require('../../assets/images/night-minaret.jpg'),
  suleymaniye: require('../../assets/images/suleymaniye.jpg'),
  mistyPines: require('../../assets/images/misty-pines.jpg'),
  mihrab: require('../../assets/images/mihrab.jpg'),
  interior: require('../../assets/images/interior.jpg'),
} satisfies Record<string, ImageSourcePropType>;

export type PhotoKey = keyof typeof PHOTOS;

/** Largeur / hauteur des photos cadrées avec `focus` (le web n'expose pas la taille d'un asset). */
export const PHOTO_RATIO: Partial<Record<PhotoKey, number>> = { homeNight: 1440 / 810 };

/** Ambiance visuelle selon la prière à venir (ou en cours) : aube, jour, après-midi, crépuscule, nuit. */
export function photoForPrayer(name: PrayerName | null | undefined): PhotoKey {
  return name ?? 'dhuhr';
}
