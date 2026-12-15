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
  end?: string
}

const fmtD = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const fmtT = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** « jusqu'au 18 déc. », « → 18:00 », « → 18 déc. 10:00 » */
export function rangeLabel(e: { start: string; end?: string; allDay?: boolean }) {
  if (!e.end) return e.allDay ? 'Toute la journée' : ''
  const sameDay = dayKey(new Date(e.start)) === dayKey(new Date(e.end))
  if (e.allDay) return sameDay ? 'Toute la journée' : `Du ${fmtD(e.start)} au ${fmtD(e.end)}`
  return sameDay ? `${fmtT(e.start)} → ${fmtT(e.end)}` : `→ ${fmtD(e.end)} ${fmtT(e.end)}`
}

export function agendaItems(events: UserEvent[], sports: SportEvent[]): AgendaItem[] {
  return [
    ...events.map((e) => ({
      id: e.id, section: e.section, title: e.title, start: e.start, end: e.end, allDay: e.allDay,
      detail: [rangeLabel(e), e.note].filter(Boolean).join(' · ') || undefined,
    })),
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

/** Vrai si l'élément touche ce jour (les événements sur plusieurs jours apparaissent chaque jour) */
export const onDay = (i: { start: string; end?: string }, key: string) => {
  const a = dayKey(new Date(i.start))
  const b = i.end ? dayKey(new Date(i.end)) : a
  return a <= key && key <= (b < a ? a : b)
}

export const itemsOnDay = (items: AgendaItem[], key: string) => items.filter((i) => onDay(i, key))
