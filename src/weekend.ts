// ---------------------------------------------------------------------------
// Week-end de course (F1, MotoGP) : essais, qualifs, sprint, course. Dans l'agenda, seulement ce qui compte pour la
// grille ou les points ; les essais libres restent dans le programme du week-end. Règles pures, testées.
// ---------------------------------------------------------------------------
import type { AgendaItem } from './agenda'
import type { SessionKind, SportEvent } from './types'
import { dayKey } from './dates'

/** Nom, durée prévue en minutes, et si la séance a sa ligne dans l'agenda */
export const SESSIONS: Record<SessionKind | 'course', { label: string; long: number; agenda?: true }> = {
  essais1: { label: 'Essais libres 1', long: 60 },
  essais2: { label: 'Essais libres 2', long: 60 },
  essais3: { label: 'Essais libres 3', long: 60 },
  qualifsSprint: { label: 'Qualifs du sprint', long: 45, agenda: true },
  sprint: { label: 'Sprint', long: 45, agenda: true },
  qualifs: { label: 'Qualifs', long: 60, agenda: true },
  course: { label: 'Course', long: 120 },
}

/** Les lignes d'agenda des séances d'une course. `of` = l'id de la course : toucher la ligne ouvre tout le week-end */
export const sessionItems = (e: SportEvent): AgendaItem[] => (e.sessions ?? []).filter((s) => SESSIONS[s.k].agenda).map((s) => ({
  id: `${e.id}|${s.k}`, of: e.id, kind: 'match', section: e.section, title: `${SESSIONS[s.k].label} · ${e.title}`, start: s.start, bits: { tag: e.tag },
}))

export interface WeekendRow { k: SessionKind | 'course'; label: string; start: string; noTime?: true; state: 'fini' | 'direct' | 'prochain' | 'avenir' }
const SOON = 7 * 86400e3
/** Le programme, jour par jour, course comprise ; vide si aucune séance n'est publiée. « prochain » seulement dans la semaine */
export function weekend(e: Pick<SportEvent, 'start' | 'sessions' | 'noTime'>, now: Date): { day: string; rows: WeekendRow[] }[] {
  if (!e.sessions?.length) return []
  const all = [...e.sessions, { k: 'course' as const, start: e.start }].sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
  const days = new Map<string, WeekendRow[]>()
  let next = false
  for (const s of all) {
    const left = new Date(s.start).getTime() - now.getTime(), { label, long } = SESSIONS[s.k]
    const state = left <= -long * 60e3 ? 'fini' : left <= 0 ? 'direct' : next || left > SOON ? 'avenir' : 'prochain'
    if (state === 'prochain') next = true
    const day = dayKey(new Date(s.start))
    days.set(day, [...(days.get(day) ?? []), { ...s, label, state, ...(s.k === 'course' && e.noTime ? { noTime: true } : {}) }])
  }
  return [...days].map(([day, rows]) => ({ day, rows }))
}
