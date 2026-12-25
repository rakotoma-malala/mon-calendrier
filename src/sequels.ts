// ---------------------------------------------------------------------------
// La suite d'une série finie : trouvée dans le programme (`episodes.json`), gardée dans la fiche (`sequel`) pour la
// retrouver après sa sortie, quand le programme ne la dit plus. Règles pures, testées ; l'écran passe par `useSeries`.
// ---------------------------------------------------------------------------
import { showOf, type Show } from './episodes'
import { isBack, seasonDone, sequelOf } from './progress'
import { since, until, keyToDate } from './dates'
import type { Media, Sequel } from './types'

/** La prochaine saison annoncée, après celle qu'on a finie. Saison finie inconnue : seulement un vrai début de saison */
export function announced(m: Omit<Media, 'id'>, shows: Show[], day: string): Sequel | undefined {
  if (m.kind !== 'serie') return
  const done = seasonDone(m.progress)
  const later = (showOf(m, shows)?.[3] ?? []).filter(([d, season]) => d >= day && season > Math.max(1, done))
  if (done && later.length && later[0][2] !== 1) return { season: later[0][1], running: true }
  const start = later.find((e) => e[2] === 1)
  return start && { season: start[1], day: start[0] }
}

/** Ce qui change quand on finit une série. `wait` : attendre la suite même si rien n'est annoncé */
export function finish(m: Omit<Media, 'id'>, shows: Show[], day: string, wait = false): Partial<Media> {
  return { status: 'termine', ...(m.status === 'termine' ? {} : { finishedAt: day }), sequel: announced(m, shows, day) ?? (wait ? {} : undefined) }
}

/** Chaque jour : une suite annoncée met la série en attente toute seule, une date qui bouge suit. Même tableau si rien ne change */
export function keepSequels(medias: Media[], shows: Show[], day: string): Media[] {
  if (!shows.length) return medias // programme pas encore lu : ne rien conclure
  const out = medias.map((m) => {
    if (m.kind !== 'serie' || m.status !== 'termine' || m.sequel === false || isBack(m, day)) return m
    const old = m.sequel, next = announced(m, shows, day) ?? (old && { season: old.season }) // plus au programme : la date est retirée
    return !next || (old && old.season === next.season && old.day === next.day && old.running === next.running) ? m : { ...m, sequel: next }
  })
  return out.some((m, i) => m !== medias[i]) ? out : medias
}

/** Ce qu'on dit d'une série en attente : « Saison 3 le 10 janvier, dans 12 jours » */
export function sequelLabel(m: Media, day: string): string {
  const s = sequelOf(m) ?? {}, name = s.season ? `Saison ${s.season}` : 'La suite'
  if (isBack(m, day)) return `${name} : ${s.day ? `sortie ${since(s.day, day)}` : 'déjà commencée'}`
  if (!s.day) return s.season ? `${name} : pas encore de date` : 'Pas encore de date connue'
  return `${name} : le ${keyToDate(s.day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, ${until(s.day, day)}`
}

/** En attente : ce qui est sorti d'abord, puis le plus proche ; sans date à la fin */
export const bySequel = (day: string) => (a: Media, b: Media) =>
  Number(isBack(b, day)) - Number(isBack(a, day)) || (sequelOf(a)?.day ?? '9').localeCompare(sequelOf(b)?.day ?? '9') || a.title.localeCompare(b.title)
