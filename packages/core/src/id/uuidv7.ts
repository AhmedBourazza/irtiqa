/**
 * UUIDv7 (RFC 9562) généré sur l'appareil (Spec §3).
 * La source d'aléa est injectée (expo-crypto sur l'appareil, crypto en Node) : le domaine reste pur.
 */
export function uuidv7(now: number, randomBytes: (n: number) => Uint8Array): string {
  const rand = randomBytes(10);
  if (rand.length < 10) throw new RangeError('randomBytes must return 10 bytes');
  const bytes = new Uint8Array(16);
  let ts = Math.floor(now);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes.set(rand, 6);
  bytes[6] = (bytes[6]! & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // variante RFC
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
