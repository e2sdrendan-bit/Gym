import type { Proposal } from './types';

export const RANK_LABELS: Record<Proposal['rank'], string> = {
  1: 'Sécurité et douleur',
  2: 'Sommeil et récupération',
  3: 'Gestion de la fatigue',
  4: 'Progression musculaire',
  5: 'Optimisation',
};

export interface Resolution {
  applied: Proposal | null;
  deferred: Proposal[];
}

/**
 * Hiérarchie de décision : la règle de rang le plus prioritaire (1) gagne.
 * Les autres sont conservées comme « mises en attente » avec leur raison.
 * À rang égal, la première proposée gagne (ordre stable).
 */
export function resolve(proposals: Proposal[]): Resolution {
  if (proposals.length === 0) return { applied: null, deferred: [] };
  const sorted = proposals
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.rank - b.p.rank || a.i - b.i)
    .map((x) => x.p);
  return { applied: sorted[0], deferred: sorted.slice(1) };
}
