import type { AgendaItem } from '../../agenda'
import { dayKey, keyToDate } from '../../dates'

export const at = (i: AgendaItem) => new Date(i.start)
export const time = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export const dayName = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b)

/** Temps restant : « 25 min », « 2h40 », puis « J-3 » */
export function countdown(d: Date, now = new Date()): string {
  const m = Math.max(0, Math.round((d.getTime() - now.getTime()) / 60000))
  if (m < 60) return `${m} min`
  if (m < 12 * 60 || sameDay(d, now)) return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
  return `J-${Math.round((keyToDate(dayKey(d)).getTime() - keyToDate(dayKey(now)).getTime()) / 86400e3)}`
}
