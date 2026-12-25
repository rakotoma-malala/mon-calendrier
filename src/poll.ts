// Sondage « On se voit quand ? » : règles pures (testées), sans store, partagées par l'app et la page src/pages/Sondage.tsx.
import type { Poll, PollSlot } from './types'

export interface PollVote { n: string; /** Dates où la personne peut (rangs) */ s: number[]; me: boolean }
export interface PollView { nick?: string; title: string; slots: PollSlot[]; chosen?: number; votes: PollVote[] }
export const POLL_LIMITS = { title: 60, name: 30, min: 2, max: 5 } as const

/** Qui peut, date par date ; `best` : la ou les dates en tête (au moins une voix) */
export function pollCount(slots: PollSlot[], votes: PollVote[]) {
  const rows = slots.map((slot, i) => ({ i, slot, who: votes.filter((v) => v.s.includes(i)).map((v) => v.n) }))
  const max = Math.max(0, ...rows.map((r) => r.who.length))
  return rows.map((r) => ({ ...r, best: max > 0 && r.who.length === max }))
}

/** « sam. 2 janv., 19:00 → 22:00 » */
export function slotLabel(s: PollSlot) {
  const a = new Date(s.start), b = new Date(s.end), hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return { day: a.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), time: `${hm(a)} → ${hm(b)}` }
}

/** Sondages dont la date reste à choisir */
export const openPolls = (polls: Poll[], now: Date) => polls.filter((p) => p.chosen === undefined && p.slots.some((x) => new Date(x.end) > now))
