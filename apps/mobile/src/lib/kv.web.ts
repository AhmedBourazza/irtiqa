/**
 * Stockage local WEB (aperçu react-native-web pour Playwright) : adaptateur simulé sur localStorage.
 * Les vérifications d'étanchéité M4 portent sur les requêtes réseau, identiques entre web et natif.
 */
const P = 'irtiqa:';
const ls = (): Storage | null => (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);

export const kv = {
  get(key: string): string | null {
    return ls()?.getItem(P + key) ?? null;
  },
  set(key: string, value: string): void {
    ls()?.setItem(P + key, value);
  },
  remove(key: string): void {
    ls()?.removeItem(P + key);
  },
  keys(prefix = ''): string[] {
    const s = ls();
    if (!s) return [];
    const out: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k?.startsWith(P + prefix)) out.push(k.slice(P.length));
    }
    return out;
  },
  wipe(): void {
    for (const k of this.keys()) ls()?.removeItem(P + k);
  },
};
