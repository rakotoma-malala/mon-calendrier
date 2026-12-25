// Ce que montre une case du calendrier : l'objet en chrome de ce qui compte ce jour-là (match du PSG, course et anniversaire d'abord),
// et le trait d'un voyage. Règles pures, testées.
import type { AgendaItem } from './agenda'
import type { SportEvent, Trip } from './types'
import { dayKey } from './dates'
import { objectOf } from './decor/scene'
import type { ObjectId } from './decor/meshes'
import { sectionById } from './sections'
import { specialDay, type SpecialDay } from './special'

/** L'emoji d'une chose, sur un téléphone sans 3D : le sien s'il est écrit devant, sinon celui de sa section */
const signOf = (i: Pick<AgendaItem, 'title' | 'section'>) => /^\p{Extended_Pictographic}(\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*/u.exec(i.title)?.[0] ?? sectionById(i.section).emoji

export interface Sign { object: ObjectId; emoji: string; /** Autres objets ce jour-là */ more: number }
const SPECIAL: Record<SpecialDay['kind'], Omit<Sign, 'more'>> = { psg: { object: 'foot', emoji: '⚽' }, gp: { object: 'moto', emoji: '🏎️' }, fete: { object: 'perso', emoji: '🎂' } }
/** Un seul objet par case, assez grand pour se lire ; puis « +n » */
export function signOfDay(items: Pick<AgendaItem, 'title' | 'section' | 'kind'>[], special?: SpecialDay): Sign | undefined {
  const all = new Map<ObjectId, string>(special ? [[SPECIAL[special.kind].object, SPECIAL[special.kind].emoji]] : [])
  for (const i of items) { const o = objectOf(i); if (!all.has(o)) all.set(o, signOf(i)) }
  const [first] = all
  return first && { object: first[0], emoji: first[1], more: all.size - 1 }
}

type Sports = Pick<SportEvent, 'section' | 'title' | 'start' | 'noTime'>
/** Couleurs du jour pour tout le mois, en ne lisant les matchs qu'une fois */
export function specialDays(days: string[], sports: Sports[]): Map<string, SpecialDay> {
  const by = new Map<string, Sports[]>()
  for (const e of sports) if (e.section === 'foot' || e.section === 'moto') { const k = dayKey(new Date(e.start)); by.set(k, [...(by.get(k) ?? []), e]) }
  return new Map(days.flatMap((k) => { const s = specialDay(k, by.get(k) ?? []); return s ? [[k, s] as const] : [] }))
}

export interface TripMark { trip: Trip; first: boolean; last: boolean; /** Jour du voyage, à partir de 1 */ n: number }
export function tripOn(day: string, trips: Trip[]): TripMark | undefined {
  const t = trips.find((t) => t.from <= day && day <= t.to)
  return t && { trip: t, first: t.from === day, last: t.to === day, n: Math.round((Date.parse(day) - Date.parse(t.from)) / 86400e3) + 1 }
}
