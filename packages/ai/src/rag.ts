/** Architecture §7 T2 / T3 — fusion RRF et vérification des citations. */

export interface Passage {
  id: string | number;
  source: string;
  ref: string;
  grade?: string | null;
  text: string;
}

/** Reciprocal Rank Fusion (k = 60) de plusieurs listes classées. */
export function rrf<T extends { id: string | number }>(lists: readonly (readonly T[])[], k = 60, limit = 8): (T & { score: number })[] {
  const scores = new Map<string | number, { item: T; score: number }>();
  for (const list of lists) {
    list.forEach((item, rank) => {
      const cur = scores.get(item.id) ?? { item, score: 0 };
      cur.score += 1 / (k + rank + 1);
      scores.set(item.id, cur);
    });
  }
  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item, score }) => ({ ...item, score }));
}

export interface Citation {
  source: string;
  ref: string;
}

/**
 * T3 — une citation n'est conservée que si elle désigne un passage EFFECTIVEMENT récupéré (même source et même référence).
 * Renvoie les citations vérifiées et le nombre de citations rejetées (0 citation non vérifiée affichée).
 */
export function verifyCitations(citations: readonly Citation[], passages: readonly Passage[]): { verified: Citation[]; rejected: number } {
  const keys = new Set(passages.map((p) => `${p.source.toLowerCase()}|${p.ref.trim()}`));
  const seen = new Set<string>();
  const verified: Citation[] = [];
  let rejected = 0;
  for (const c of citations) {
    const key = `${String(c.source).toLowerCase()}|${String(c.ref).trim()}`;
    if (!keys.has(key)) {
      rejected++;
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      verified.push({ source: c.source, ref: c.ref });
    }
  }
  return { verified, rejected };
}
