import type { AgendaItem } from '../../agenda'
import { dayKey } from '../../dates'

export const at = (i: AgendaItem) => new Date(i.start)
export const time = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export const dayName = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b)
export const isPast = (d: Date) => d.getTime() < Date.now()

/** Aujourd'hui + les 6 jours suivants */
export const inWeek = (items: AgendaItem[]) => {
  const from = new Date(); from.setHours(0, 0, 0, 0)
  const to = new Date(from); to.setDate(to.getDate() + 7)
  return items.filter((i) => at(i) >= from && at(i) < to)
}
