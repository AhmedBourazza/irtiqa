/** Localisation APPROXIMATIVE (Spec §6) : précision « réduite », coordonnées arrondies à ~1 km avant tout envoi. */
import * as Location from 'expo-location';

export async function approximatePosition(): Promise<{ lat: number; lon: number } | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
    return { lat: pos.coords.latitude, lon: pos.coords.longitude };
  } catch {
    return null;
  }
}

/** Cap vrai de l'appareil (Qibla) ; null si aucun capteur (web, émulateur sans magnétomètre). */
export async function watchHeading(cb: (deg: number) => void): Promise<(() => void) | null> {
  try {
    const sub = await Location.watchHeadingAsync((h) => cb(h.trueHeading >= 0 ? h.trueHeading : h.magHeading));
    return () => sub.remove();
  } catch {
    return null;
  }
}
