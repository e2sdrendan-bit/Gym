/** Recherche YouTube de la technique (nom anglais, plus de résultats). Seul le nom de l'exercice quitte l'app. */
export function demoUrl(englishName: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${englishName} proper form`)}`;
}
