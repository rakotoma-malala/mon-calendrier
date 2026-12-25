// Ce que montre une case du calendrier : un point par section où il y a quelque chose, et la bande d'un voyage.
// `specialDays` (PSG, course, anniversaire) se lit dans le nom de la case. Règles pures, testées.
import type { AgendaItem } from './agenda'
import type { SectionId, SportEvent, Trip } from './types'
import { dayKey } from './dates'
import { specialDay, type SpecialDay } from './special'

/** Au plus trois points, un par section ; au-delà, deux et « +n » */
export function signs(items: Pick<AgendaItem, 'section'>[]): { shown: SectionId[]; more: number } {
  const all = [...new Set(items.map((i) => i.section))]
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
