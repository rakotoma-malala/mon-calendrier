import type { AgendaItem } from '../../agenda'
import { dayKey } from '../../dates'

export const at = (i: AgendaItem) => new Date(i.start)
export const time = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export const dayName = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b)
