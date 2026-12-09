import { addDays, daysBetween } from './dates';
import { blockDefAt, ROTATION, variantAt, type BlockDef, type Structure } from '../data/program';

export interface DayCounter {
  /** Jour depuis le départ (1 = jour de départ). Négatif ou 0 = avant le départ. */
  day: number;
  /** Année du programme : 1, 2, 3… (l'app continue après le jour 365). */
  year: number;
  dayInYear: number;
  started: boolean;
  daysUntilStart: number;
}

export function dayCounter(startDate: string, todayIso: string): DayCounter {
  const diff = daysBetween(startDate, todayIso);
  if (diff < 0) return { day: 0, year: 1, dayInYear: 0, started: false, daysUntilStart: -diff };
  const day = diff + 1;
  return { day, year: Math.floor((day - 1) / 365) + 1, dayInYear: ((day - 1) % 365) + 1, started: true, daysUntilStart: 0 };
}

export interface SessionSlot {
  sessionNumber: number;
  blockIndex: number;
  block: BlockDef;
  /** Position dans le bloc, à partir de 0. */
  sessionInBlock: number;
  blockLength: number;
  isDeload: boolean;
  templateId: string;
  variant: 0 | 1;
  structure: Structure;
}

export function blockLength(def: BlockDef, sessionsPerWeek: number): { work: number; deload: number } {
  if (def.fixedSessions) return { work: def.fixedSessions, deload: 0 };
  return { work: def.workWeeks * sessionsPerWeek, deload: def.deloadWeeks * sessionsPerWeek };
}

/**
 * Séance n° `sessionNumber` (1, 2, 3… sans fin). Les séances sont numérotées
 * indépendamment des dates : une séance manquée ne décale rien et ne se double pas.
 */
export function slotFor(sessionNumber: number, sessionsPerWeek: number): SessionSlot {
  if (sessionNumber < 1) throw new Error('Le numéro de séance commence à 1');
  let remaining = sessionNumber - 1;
  let i = 0;
  // Boucle bornée : chaque bloc contient au moins 1 séance.
  for (;;) {
    const def = blockDefAt(i);
    const len = blockLength(def, sessionsPerWeek);
    const total = len.work + len.deload;
    if (remaining < total) {
      const rot = ROTATION[def.structure];
      return {
        sessionNumber,
        blockIndex: i,
        block: def,
        sessionInBlock: remaining,
        blockLength: total,
        isDeload: remaining >= len.work,
        templateId: rot[remaining % rot.length],
        variant: variantAt(i),
        structure: def.structure,
      };
    }
    remaining -= total;
    i++;
  }
}

export interface DateRange {
  start: string;
  end: string; // inclus
}

export interface ProjectionInput {
  from: string;
  count: number;
  nextSessionNumber: number;
  sessionsPerWeek: number;
  /** Dates des séances déjà faites (pour respecter repos et maximum par semaine). */
  doneDates: string[];
  /** Vacances, jours bloqués, jours sautés. */
  blocked: DateRange[];
}

export interface ProjectedSession {
  sessionNumber: number;
  date: string;
  templateId: string;
}

function isBlocked(d: string, blocked: DateRange[]) {
  return blocked.some((r) => d >= r.start && d <= r.end);
}

/**
 * Propose des dates pour les prochaines séances :
 *  - corps complet : jamais deux jours de suite ;
 *  - haut/bas : au plus deux jours de suite ;
 *  - au plus `sessionsPerWeek` séances sur 7 jours glissants ;
 *  - jamais pendant les vacances ou les jours bloqués.
 * Ce n'est qu'une proposition : l'app donne toujours la prochaine séance de la file.
 */
export function projectUpcoming(input: ProjectionInput): ProjectedSession[] {
  const out: ProjectedSession[] = [];
  const dates = new Set(input.doneDates);
  let d = input.from;
  let n = input.nextSessionNumber;
  for (let guard = 0; out.length < input.count && guard < 400; guard++, d = addDays(d, 1)) {
    if (isBlocked(d, input.blocked) || dates.has(d)) continue;
    const slot = slotFor(n, input.sessionsPerWeek);
    const maxConsecutive = slot.structure === 'FB' ? 1 : 2;
    let run = 0;
    for (let k = 1; k <= maxConsecutive; k++) if (dates.has(addDays(d, -k))) run++;
    if (run >= maxConsecutive) continue;
    let inWeek = 0;
    for (let k = 1; k <= 6; k++) if (dates.has(addDays(d, -k))) inWeek++;
    if (inWeek >= input.sessionsPerWeek) continue;
    out.push({ sessionNumber: n, date: d, templateId: slot.templateId });
    dates.add(d);
    n++;
  }
  return out;
}
