// ---------------------------------------------------------------------------
// La semaine qui vient, sur une page : rendez-vous, matchs, dépenses qui tombent, ce qu'il reste à préparer.
// Règles pures, testées ; l'affichage est dans src/forms/WeekSheet.tsx.
// ---------------------------------------------------------------------------
import { isPlan, type Agenda, type AgendaItem } from './agenda'
import { upcomingOccurrences } from './budget/logic'
import { addDays, dayKey, daysBetween, keyToDate, until } from './dates'
import { daysFrom, dishesOn } from './menu'
import { choreState, reminders } from './pense'
import type { AppData, SectionId, TxKind } from './types'
import { halfOff, HALF_LABEL, holidayOf, leaveOn, statusOf } from './work'

/** Le dimanche : lundi → dimanche. Les autres jours : les 7 jours à partir d'aujourd'hui */
export const weekStart = (day: string) => (keyToDate(day).getDay() ? day : dayKey(addDays(keyToDate(day), 1)))

export interface Prep { id: string; title: string; detail?: string; /** Onglet du pense-bête, sinon section */ sub?: string; section: SectionId }
export interface WeekDay { day: string; tag?: string; items: AgendaItem[]; menu: string[] }

export function weekAhead(d: AppData, agenda: Pick<Agenda, 'day'>, from: string) {
  const keys = daysFrom(from), to = keys[6]
  const days = keys.map((day): WeekDay => {
    const half = halfOff(d.work, day)
    return {
      day, items: agenda.day(day).all.filter((i) => i.kind !== 'presence' && i.kind !== 'cine' && i.kind !== 'budget'), menu: dishesOn(d.menu, d.dishes, day).map((x) => x.name),
      tag: holidayOf(day) ? `🎉 ${holidayOf(day)}` : leaveOn(d.work, day) ? `🌴 Congé${half ? ` ${HALF_LABEL[half.half]}` : ''}` : statusOf(d.work, day) === 'tt' ? '🏠 Télétravail' : undefined,
    }
  })
  const money = [
    ...d.transactions.filter((t) => !t.ignored && t.date >= from && t.date <= to).map((t) => ({ id: t.id, day: t.date, label: t.label, amount: t.amount, kind: t.kind })),
    ...upcomingOccurrences(d.recurrings, d.transactions, from, to).map(({ r, date }) => ({ id: `${r.id}|${date}`, day: date, label: r.label, amount: r.amount, kind: r.kind })),
  ].sort((a, b) => a.day.localeCompare(b.day))
  const sum = (k: TxKind) => money.filter((m) => m.kind === k).reduce((n, m) => n + m.amount, 0)
  const now = reminders(d, from), known = new Set(now.map((r) => r.id))
  const prep: Prep[] = [
    ...d.tasks.filter((t) => !t.done && t.date < from && daysBetween(t.date, from) <= 14).map((t) => ({ id: t.id, title: t.text, detail: 'Pas encore fait', section: 'travail' as const })),
    ...now.map((r) => ({ id: r.id, title: r.title, detail: r.detail, sub: r.kind, section: 'pense' as const })),
    ...d.trips.filter((t) => !known.has(t.id) && t.from >= from && t.from <= to).flatMap((t) => {
      const n = t.items.filter((x) => !x.done).length
      return n ? [{ id: t.id, title: `🧳 ${t.name} ${until(t.from, from)}`, detail: `Encore ${n} chose${n > 1 ? 's' : ''} à mettre dans la valise`, sub: 'valises', section: 'pense' as const }] : []
    }),
    ...d.chores.map((c) => ({ c, s: choreState(c, from) })).filter(({ c, s }) => !known.has(c.id) && s.left !== undefined && s.left <= 6)
      .map(({ c, s }) => ({ id: c.id, title: c.name, detail: s.next && `${s.next.charAt(0).toUpperCase()}${s.next.slice(1)}`, sub: 'refaire', section: 'pense' as const })),
  ]
  const unique = [...new Map(days.flatMap((x) => x.items).map((i) => [i.id, i])).values()]
  return {
    from, to, days, money, out: sum('depense'), in: sum('revenu'), prep,
    matches: unique.filter((i) => i.kind === 'match' && !i.of).length,
    plans: unique.filter(isPlan).length,
  }
}
export type WeekAhead = ReturnType<typeof weekAhead>

/** Proposée sur l'accueil le dimanche à partir de 16 h, et le lundi matin */
export const weekMoment = (now: Date) => (now.getDay() === 0 && now.getHours() >= 16) || (now.getDay() === 1 && now.getHours() < 10)
