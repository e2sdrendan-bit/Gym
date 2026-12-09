// Dates locales au format AAAA-MM-JJ (pas d'UTC : on veut le jour vécu au Québec).

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // midi : évite les soucis d'heure avancée
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86400000);
}

export function today(): string {
  return toISODate(new Date());
}

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const JOURS_LONGS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function shortDate(iso: string): string {
  const d = parseISODate(iso);
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

export function longDate(iso: string): string {
  const d = parseISODate(iso);
  return `${JOURS_LONGS[d.getDay()]} ${d.getDate()} ${MOIS_LONGS[d.getMonth()]}`;
}

export function relativeDay(iso: string, ref: string): string {
  const n = daysBetween(ref, iso);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return 'Demain';
  return shortDate(iso);
}

/** Prochain lundi (ou aujourd'hui si on est lundi). */
export function nextMonday(from: string): string {
  const d = parseISODate(from);
  const delta = (8 - d.getDay()) % 7;
  return addDays(from, delta);
}

/** Lundi de la semaine qui contient cette date. */
export function mondayOf(iso: string): string {
  const d = parseISODate(iso);
  return addDays(iso, -((d.getDay() + 6) % 7));
}
