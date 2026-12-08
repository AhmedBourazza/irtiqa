/**
 * Arbitre astronomique INDÉPENDANT d'adhan-js et d'aladhan (algorithme solaire NOAA, Meeus simplifié).
 * Sert à départager Asr : aladhan (PrayTimes) diverge de 1 à 2 min près des équinoxes, l'heure astronomique
 * (ombre = ombre de midi + 1 × hauteur, déclinaison au midi solaire) tranche.
 */
const rad = Math.PI / 180;

function sun(t: Date): { dec: number; eot: number } {
  const jd = t.getTime() / 86_400_000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * rad) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * rad) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * rad) * 0.000289;
  const om = 125.04 - 1934.136 * T;
  const lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * rad);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(om * rad);
  const dec = Math.asin(Math.sin(eps * rad) * Math.sin(lam * rad)) / rad;
  const y = Math.tan((eps / 2) * rad) ** 2;
  const eot = (4 / rad) * (y * Math.sin(2 * L0 * rad) - 2 * e * Math.sin(M * rad) + 4 * e * y * Math.sin(M * rad) * Math.cos(2 * L0 * rad) - 0.5 * y * y * Math.sin(4 * L0 * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
  return { dec, eot };
}

function altitude(t: Date, lat: number, lon: number): number {
  const { dec, eot } = sun(t);
  const mins = t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60 + t.getUTCMilliseconds() / 60_000;
  const ha = (mins + eot + 4 * lon) / 4 - 180;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec * rad) + Math.cos(lat * rad) * Math.cos(dec * rad) * Math.cos(ha * rad)) / rad;
}

/** Heure d'Asr (UTC) pour un jour civil `YYYY-MM-DD`, facteur d'ombre 1 (shafi'i) ou 2 (hanafi). */
export function referenceAsr(day: string, lat: number, lon: number, shadow = 1): Date {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  let noon = new Date(midnight + 12 * 3600e3);
  for (let i = 0; i < 3; i++) noon = new Date(midnight + (720 - 4 * lon - sun(noon).eot) * 60_000);
  const dec = sun(noon).dec;
  const target = Math.atan(1 / (shadow + Math.tan(Math.abs(lat - dec) * rad))) / rad;
  let a = noon.getTime();
  let b = a + 9 * 3600e3;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (altitude(new Date(m), lat, lon) > target) a = m;
    else b = m;
  }
  return new Date(a);
}
