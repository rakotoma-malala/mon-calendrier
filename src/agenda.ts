import type { Recurring, SectionId, SportEvent, Transaction, UserEvent } from './types'
import { euros, upcomingOccurrences } from './budget/logic'
import { dayKey } from './dates'

/** Élément affiché dans le calendrier : événement perso ou match/course */
export interface AgendaItem {
  id: string
  section: SectionId
  title: string
  start: string
  detail?: string
  allDay?: boolean
}

export function agendaItems(events: UserEvent[], sports: SportEvent[]): AgendaItem[] {
  return [
    ...events.map((e) => ({ id: e.id, section: e.section, title: e.title, start: e.start, detail: e.note })),
    ...sports.map((s) => ({
      id: s.id,
      section: s.section,
      title: s.title,
      start: s.start,
      detail: [s.tag, s.competition, s.result].filter(Boolean).join(' · '),
    })),
  ].sort((a, b) => a.start.localeCompare(b.start))
}

/** Budget dans le calendrier : dépenses/revenus notés + échéances récurrentes à venir */
export function budgetItems(txs: Transaction[], recs: Recurring[], todayKey: string, until: string): AgendaItem[] {
  const at = (d: string) => new Date(`${d}T12:00:00`).toISOString()
  const sign = (k: string) => (k === 'revenu' ? '+' : '−')
  return [
    ...txs.filter((t) => !t.ignored).map((t) => ({
      id: t.id, section: 'budget' as const, start: at(t.date), allDay: true,
      title: `${sign(t.kind)}${euros(t.amount)} · ${t.label}`,
      detail: [t.category, t.recurringId && '🔁 récurrent', t.date > todayKey && 'prévu'].filter(Boolean).join(' · '),
    })),
    ...upcomingOccurrences(recs, txs, todayKey, until).map(({ r, date }) => ({
      id: `${r.id}|${date}`, section: 'budget' as const, start: at(date), allDay: true,
      title: `${sign(r.kind)}${euros(r.amount)} · ${r.label}`, detail: `${r.category} · 🔁 prévu`,
    })),
  ]
}

export const itemsOnDay = (items: AgendaItem[], key: string) =>
  items.filter((i) => dayKey(new Date(i.start)) === key)
