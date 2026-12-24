// Progression d'une série (« S2E5 ») : bouton « +1 épisode ».
/** Épisode suivant : le dernier nombre augmente (« S2E5 » → « S2E6 », « Épisode 9 » → « Épisode 10 ») ; vide → « S1E1 » */
export function nextEpisode(p = ''): string {
  if (!p.trim()) return 'S1E1'
  if (!/\d/.test(p)) return `${p.trim()} E1`
  return p.replace(/(\d+)(?=\D*$)/, (n) => String(+n + 1).padStart(n.length, '0'))
}
/** Saison suivante, seulement si la saison est écrite (« S2E10 » → « S3E1 ») */
export function nextSeason(p = ''): string | null {
  const m = p.match(/s(?:aison)?\s*(\d+)/i)
  return m ? `S${+m[1] + 1}E1` : null
}
