import type { SectionId, SportEvent, UserEvent } from './types'
import { dayKey } from './dates'

/** Élément affiché dans le calendrier : événement perso ou match/course */
export interface AgendaItem {
  id: string
  section: SectionId
  title: string
  start: string
  detail?: string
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

export const itemsOnDay = (items: AgendaItem[], key: string) =>
  items.filter((i) => dayKey(new Date(i.start)) === key)
