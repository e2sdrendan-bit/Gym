export type Unit = 'lb' | 'kg';

export const LB_PER_KG = 2.20462;

/** Arrondit une charge au cran disponible le plus proche (jamais sous le cran). */
export function roundToIncrement(load: number, increment: number): number {
  if (increment <= 0) return Math.round(load * 10) / 10;
  const r = Math.round(load / increment) * increment;
  return Math.max(increment, Math.round(r * 100) / 100);
}

export function formatLoad(lb: number, unit: Unit): string {
  if (lb === 0) return 'Poids du corps';
  if (unit === 'kg') return `${(Math.round((lb / LB_PER_KG) * 2) / 2).toString().replace('.', ',')} kg`;
  return `${lb.toString().replace('.', ',')} lb`;
}
