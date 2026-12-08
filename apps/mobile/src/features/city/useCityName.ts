/** Nom de la ville choisie, dans la langue de l'app (arabe si disponible dans GeoNames). */
import { useApp } from '../../state/store';
import { arabicCityName } from '../../lib/cities';

export function useCityName(): string | null {
  const ps = useApp((s) => s.prayerSettings);
  const locale = useApp((s) => s.profile?.locale ?? 'fr');
  if (!ps.cityName) return null;
  if (locale !== 'ar') return ps.cityName;
  return arabicCityName(ps.cityId) ?? ps.cityName;
}
