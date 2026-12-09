/**
 * Suppléments jugés selon les preuves. Niveaux :
 *  A = preuves solides et répétées chez des personnes qui font de la musculation
 *  B = utile dans une situation précise
 *  C = preuves faibles ou bénéfice minime
 *  D = inutile si l'alimentation est correcte, ou risqué
 * Prix : estimations indicatives en $ CA (pas en temps réel).
 */

export type Evidence = 'A' | 'B' | 'C' | 'D';

export interface Supplement {
  id: string;
  name: string;
  evidence: Evidence;
  verdict: string;
  dose?: string;
  when?: string;
  caution?: string;
  monthlyCost?: number;
  sources: string[];
  /** Peut être coché chaque jour dans l'app. */
  trackable: boolean;
}

export const EVIDENCE_LABELS: Record<Evidence, string> = {
  A: 'Preuves solides',
  B: 'Utile dans certains cas',
  C: 'Preuves faibles',
  D: 'Inutile ou à éviter',
};

export const SUPPLEMENTS: Supplement[] = [
  {
    id: 'creatine', name: 'Créatine monohydrate', evidence: 'A', trackable: true,
    verdict: 'Le supplément le mieux étudié : plus de force et de masse musculaire avec l’entraînement. Sécuritaire chez l’adulte en santé.',
    dose: '3–5 g par jour, tous les jours (pas besoin de « phase de charge »)',
    when: 'N’importe quand ; le plus simple : avec un repas. La régularité compte, pas l’heure.',
    caution: '+1 à 2 lb sur la balance la 1re semaine (eau dans le muscle), c’est normal. Prends la forme « monohydrate » simple, idéalement avec un sceau de tierce partie (NSF, Informed Sport).',
    monthlyCost: 8,
    sources: ['Kreider 2017, ISSN position stand (créatine)', 'Antonio 2021, Common questions and misconceptions about creatine'],
  },
  {
    id: 'whey', name: 'Protéine en poudre (whey)', evidence: 'B', trackable: false,
    verdict: 'Ce n’est que de la nourriture pratique. Utile seulement si tu n’atteins pas ton repère de protéines avec tes repas.',
    dose: '1 mesure (≈ 25 g de protéines) au besoin',
    when: 'Quand ça t’arrange, par exemple après la séance si le souper est loin.',
    monthlyCost: 30,
    sources: ['Jäger 2017, ISSN position stand (protéines)', 'Morton 2018, méta-analyse'],
  },
  {
    id: 'vitd', name: 'Vitamine D', evidence: 'B', trackable: true,
    verdict: 'Au Québec, d’octobre à avril, le soleil ne suffit pas à en produire. Utile pour la santé des os si tu en manques ; aucun effet prouvé sur le muscle si ton taux est normal.',
    dose: '1000 UI par jour d’octobre à avril (Santé Canada : apport recommandé 600 UI, limite 4000 UI)',
    when: 'Avec un repas qui contient un peu de gras.',
    monthlyCost: 2,
    sources: ['Santé Canada, apports nutritionnels de référence (vitamine D)', 'Ostéoporose Canada, recommandations'],
  },
  {
    id: 'cafeine', name: 'Caféine', evidence: 'A', trackable: false,
    verdict: 'Améliore un peu la performance. Mais tu en bois rarement et tu t’entraînes le soir : elle risque de nuire à ton sommeil, qui compte plus.',
    dose: 'Si tu en prends : 1–3 mg/kg (≈ 70–200 mg), 30–60 min avant',
    caution: 'Pas dans les 6–8 h avant le coucher. Pas de boissons énergisantes à répétition.',
    sources: ['Guest 2021, ISSN position stand (caféine)', 'Drake 2013, caféine 6 h avant le coucher'],
  },
  {
    id: 'omega3', name: 'Oméga-3 (huile de poisson)', evidence: 'C', trackable: true,
    verdict: 'Bon pour la santé générale si tu ne manges presque jamais de poisson. Effet sur le muscle faible ou nul.',
    dose: '≈ 250–500 mg EPA+DHA par jour, ou 2 repas de poisson par semaine',
    monthlyCost: 10,
    sources: ['Guide alimentaire canadien', 'Rossato 2020, revue omega-3 et muscle'],
  },
  {
    id: 'multi', name: 'Multivitamine', evidence: 'C', trackable: true,
    verdict: 'Ne fait pas gagner de muscle. Peut combler des trous si tu manges peu de fruits et légumes, mais améliorer les repas vaut mieux.',
    monthlyCost: 6,
    sources: ['US Preventive Services Task Force 2022'],
  },
  {
    id: 'bcaa', name: 'BCAA / acides aminés', evidence: 'D', trackable: false,
    verdict: 'Inutiles si tu manges assez de protéines : elles en contiennent déjà. Argent mieux dépensé en nourriture.',
    sources: ['Wolfe 2017, BCAA et synthèse protéique', 'Plotkin 2021, revue BCAA'],
  },
  {
    id: 'preworkout', name: 'Pré-entraînement (mélanges)', evidence: 'D', trackable: false,
    verdict: 'Surtout de la caféine (souvent 200–400 mg) avec des ingrédients sous-dosés. Le soir, nuit au sommeil.',
    caution: 'Doses souvent élevées en caféine ; à éviter le soir.',
    sources: ['Jagim 2019, analyse des pré-entraînements vendus'],
  },
  {
    id: 'bruleurs', name: '« Brûleurs de gras », boosters de testostérone', evidence: 'D', trackable: false,
    verdict: 'Pas d’effet démontré ; certains produits contiennent des substances interdites ou dangereuses. À éviter.',
    caution: 'Santé Canada publie régulièrement des avis sur des produits contaminés.',
    sources: ['Santé Canada, Canadiens en santé : rappels et avis', 'Clemesha 2020, boosters de testostérone'],
  },
];

export const SUPPLEMENT_BY_ID: Record<string, Supplement> = Object.fromEntries(SUPPLEMENTS.map((s) => [s.id, s]));
