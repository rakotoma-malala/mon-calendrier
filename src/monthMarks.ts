// Ce que montre une case du calendrier : de petits dessins (l'emoji de chaque chose prévue), les couleurs du jour
// (PSG, course, anniversaire) et la bande d'un voyage. Règles pures, testées.
import type { AgendaItem } from './agenda'
import type { SportEvent, Trip } from './types'
import { dayKey } from './dates'
import { sectionById } from './sections'
import { specialDay, type SpecialDay } from './special'

/** L'emoji d'une chose : le sien s'il est écrit devant, sinon celui de sa section */
export const signOf = (i: Pick<AgendaItem, 'title' | 'section'>) => /^\p{Extended_Pictographic}(\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*/u.exec(i.title)?.[0] ?? sectionById(i.section).emoji

/** Au plus trois dessins, chacun une fois ; au-delà, deux et « +n » */
export function signs(items: Pick<AgendaItem, 'title' | 'section'>[]): { shown: string[]; more: number } {
  const all = [...new Set(items.map(signOf))]
  return all.length > 3 ? { shown: all.slice(0, 2), more: all.length - 2 } : { shown: all, more: 0 }
}

type Sports = Pick<SportEvent, 'section' | 'title' | 'start' | 'noTime'>
/** Couleurs du jour pour tout le mois, en ne lisant les matchs qu'une fois */
export function specialDays(days: string[], sports: Sports[]): Map<string, SpecialDay> {
  const by = new Map<string, Sports[]>()
  for (const e of sports) if (e.section === 'foot' || e.section === 'moto') { const k = dayKey(new Date(e.start)); by.set(k, [...(by.get(k) ?? []), e]) }
  return new Map(days.flatMap((k) => { const s = specialDay(k, by.get(k) ?? []); return s ? [[k, s] as const] : [] }))
}

export interface TripMark { trip: Trip; first: boolean; last: boolean; /** Jour du voyage, à partir de 1 */ n: number; color: string }
const COLORS = ['#e8590c', '#0c8599', '#9c36b5', '#2b8a3e']
/** Le voyage du jour ; chacun garde sa couleur d'un bout à l'autre */
export function tripOn(day: string, trips: Trip[]): TripMark | undefined {
  const i = trips.findIndex((t) => t.from <= day && day <= t.to), t = trips[i]
  return t && { trip: t, first: t.from === day, last: t.to === day, n: Math.round((Date.parse(day) - Date.parse(t.from)) / 86400e3) + 1, color: COLORS[i % COLORS.length] }
}
