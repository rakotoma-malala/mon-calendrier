// Où on en est d'une série : la progression (« S2E5 »), et sur quelle étagère elle est rangée.
import type { Media, MediaStatus, Sequel } from './types'

/** Épisode suivant : le dernier nombre augmente (« S2E5 » → « S2E6 », « Épisode 9 » → « Épisode 10 ») ; vide → « S1E1 » */
export function nextEpisode(p = ''): string {
  if (!p.trim()) return 'S1E1'
  if (!/\d/.test(p)) return `${p.trim()} E1`
  return p.replace(/(\d+)(?=\D*$)/, (n) => String(+n + 1).padStart(n.length, '0'))
}
const SEASON = /s(?:aison)?\s*(\d+)/i
/** Saison suivante, seulement si la saison est écrite (« S2E10 » → « S3E1 ») */
export function nextSeason(p = ''): string | null {
  const m = p.match(SEASON)
  return m ? `S${+m[1] + 1}E1` : null
}
/** Dernière saison finie d'après la progression d'une série terminée : « S2E10 » → 2, « S3E1 » → 2 (la 3 est encore à voir), pas écrite → 0 */
export function seasonDone(p = ''): number {
  const m = p.match(SEASON)
  return m ? +m[1] - (/^\D+0*1\D*$/.test(p.slice(m.index! + m[0].length)) ? 1 : 0) : 0
}

/** Étagères de la page Séries / Films / Livres : les états d'une fiche, plus « en attente de la suite » */
export type Shelf = MediaStatus | 'attente'
type Fiche = Pick<Media, 'kind' | 'status' | 'sequel'>

/** La suite attendue ; undefined = on n'attend rien */
export const sequelOf = (m: Fiche): Sequel | undefined => (m.kind === 'serie' && m.status === 'termine' && m.sequel) || undefined
export const shelfOf = (m: Fiche): Shelf => (sequelOf(m) ? 'attente' : m.status)
/** La suite attendue est sortie */
export const isBack = (m: Fiche, day: string) => { const s = sequelOf(m); return !!s && (!!s.running || (!!s.day && s.day <= day)) }

/** Où reprendre : la saison qui suit celle qu'on a finie, sinon celle qui vient d'être annoncée */
export function resumeAt(m: Pick<Media, 'progress'> & Fiche): string | undefined {
  const season = seasonDone(m.progress) ? seasonDone(m.progress) + 1 : sequelOf(m)?.season
  return season ? `S${season}E1` : m.progress
}
