// ---------------------------------------------------------------------------
// Prochains épisodes : le programme de toutes les séries (`episodes.json`, préparé chaque nuit) croisé ici, sur le
// téléphone, avec les séries de la liste. En cours : chaque épisode ; à voir ou terminée : seulement un début de saison
// (rien si on n'attend plus la suite).
// ---------------------------------------------------------------------------
import type { AgendaItem } from './agenda'
import { shelfOf } from './progress'
import type { Media } from './types'

/** [titre FR, titre original ou "", année ou 0, [jour, saison, épisode][]] */
export type Show = [fr: string, en: string, year: number, eps: [day: string, season: number, number: number][]]
export interface Airing { media: Media; day: string; label: string }

export const normTitle = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// Le fichier compte des centaines de séries : rangées par titre une seule fois
const indexes = new WeakMap<Show[], Map<string, Show[]>>()
function indexOf(shows: Show[]) {
  let index = indexes.get(shows)
  if (index) return index
  index = new Map()
  for (const s of shows) for (const t of new Set([normTitle(s[0]), normTitle(s[1])])) if (t) index.set(t, [...(index.get(t) ?? []), s])
  indexes.set(shows, index)
  return index
}

/** La série du programme qui correspond à une fiche : même titre (français ou original), et l'année si elle est connue */
export function showOf(m: Pick<Media, 'title' | 'year'>, shows: Show[]): Show | undefined {
  const same = indexOf(shows).get(normTitle(m.title)) ?? []
  if (!m.year) return same[0] // les plus connues d'abord dans le fichier
  return same.find((s) => s[2] === m.year) ?? same.find((s) => !s[2] || Math.abs(s[2] - m.year!) === 1)
}

const range = (l: number[]) => (l.length === 1 ? `E${l[0]}` : l.at(-1)! - l[0] === l.length - 1 ? `E${l[0]} à E${l.at(-1)}` : `${l.length} épisodes`)

export function airings(medias: Media[], shows: Show[], from: string): Airing[] {
  return medias.filter((m) => m.kind === 'serie' && (m.status !== 'termine' || m.sequel !== false)).flatMap((media) => {
    const eps = showOf(media, shows)?.[3].filter(([day]) => day >= from) ?? []
    return [...new Set(eps.map(([day]) => day))].flatMap((day): Airing[] => {
      const today = eps.filter((e) => e[0] === day), first = today.find((e) => e[2] === 1)
      if (media.status !== 'en-cours' && !first) return []
      const season = (first ?? today[0])[1], label = `S${season} · ${range(today.filter((e) => e[1] === season).map((e) => e[2]))}`
      return [{ media, day, label: first ? `${season === 1 ? 'Début de la série' : `Saison ${season}`} · ${label.split(' · ')[1]}` : label }]
    })
  }).sort((a, b) => a.day.localeCompare(b.day))
}

export const episodeItems = (medias: Media[], shows: Show[], from: string): AgendaItem[] =>
  airings(medias, shows, from).map(({ media, day, label }) => ({ id: `ep-${media.id}-${day}`, kind: 'episode', section: 'medias', sub: shelfOf(media), title: `📺 ${media.title}`, bits: { info: label }, start: `${day}T00:00`, allDay: true }))
