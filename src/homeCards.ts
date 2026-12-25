// ---------------------------------------------------------------------------
// Quelles cartes sur l'accueil, et dans quel ordre : seul endroit qui le décide (les cartes ne font qu'afficher).
// Au-dessus des boutons d'ajout : une seule grande carte (billet qui approche ou direct du PSG) et les demandes de
// RDV, qui attendent une réponse. Tout le reste vient en dessous. Nouvelle carte = une ligne dans `BELOW`.
// ---------------------------------------------------------------------------
import type { AppData, Poll, Prediction, SportEvent, Ticket, UserEvent } from './types'
import { dayKey, daysBetween } from './dates'
import { yearSeason, yearToTell } from './monthRecap'
import { reminders, type Reminder } from './pense'
import { openPolls } from './poll'
import { nextToPredict } from './predictions'
import { verdict } from './scoring'
import { liveEvent } from './special'
import { backupDue } from './storage'
import { ticketsNow, ticketStart } from './tickets'
import { toCelebrate, type Trophy } from './trophies'
import { weekMoment } from './week'
import { yearAgo, type Souvenir } from './yearAgo'

export interface Countdown { event: UserEvent; left: number }
export type HomeCard =
  | { id: 'direct' } | { id: 'demandes' } | { id: 'semaine' } | { id: 'sauvegarde' }
  | { id: 'billet'; ticket: Ticket }
  /** À donner (`next`), sinon le verdict du dernier (`done`) */
  | { id: 'prono'; next?: SportEvent; done?: Prediction }
  | { id: 'sondage'; poll: Poll }
  | { id: 'trophees'; won: Trophy[] }
  | { id: 'bilan'; year: number }
  | { id: 'rebours'; list: Countdown[] }
  | { id: 'rappels'; list: Reminder[] }
  | { id: 'souvenir'; memory: Souvenir }

export interface HomeState {
  data: AppData
  sports: SportEvent[]
  now: Date
  /** Demandes de RDV sans réponse */
  asked: number
  backup: { last?: string; snoozed?: string }
}
type Seen = HomeState & { day: string }

const HOUR = 3600e3

const BELOW: ((s: Seen) => (HomeCard | false | undefined)[])[] = [
  ({ data, sports, now }) => {
    const next = nextToPredict(sports, now, 36)
    if (next && !data.predictions.some((p) => p.id === next.id)) return [{ id: 'prono', next }]
    const done = data.predictions.filter((p) => p.result && verdict(p) && now.getTime() - new Date(p.start).getTime() < 36 * HOUR).sort((a, b) => b.start.localeCompare(a.start))[0]
    return [done && { id: 'prono', done }]
  },
  ({ now }) => [weekMoment(now) && { id: 'semaine' }],
  // Affichée une fois qu'il y a une réponse (les votes sont lus sur le serveur par la carte)
  ({ data, now }) => openPolls(data.polls, now).slice(0, 2).map((poll) => ({ id: 'sondage', poll })),
  ({ data }) => { const won = toCelebrate(data); return [won.length > 0 && { id: 'trophees', won }] },
  ({ data, day }) => [yearSeason(day) && data.yearSeen !== yearToTell(day) && { id: 'bilan', year: yearToTell(day) }],
  ({ data, backup, day }) => {
    const used = data.events.length + data.tasks.length + data.transactions.length + data.perfumes.length > 0
    return [used && backupDue(backup.last, backup.snoozed, day) && { id: 'sauvegarde' }]
  },
  ({ data, day }) => {
    const list = data.events.filter((e) => e.countdown && !e.repeat).map((event) => ({ event, left: daysBetween(day, dayKey(new Date(event.start))) }))
      .filter((x) => x.left >= 0).sort((a, b) => a.left - b.left || a.event.start.localeCompare(b.event.start))
    return [list.length > 0 && { id: 'rebours', list }]
  },
  ({ data, day }) => { const list = reminders(data, day); return [list.length > 0 && { id: 'rappels', list }] },
  ({ data, day }) => { const memory = yearAgo(data, day); return [memory && { id: 'souvenir', memory }] },
]

/** Les cartes à montrer au-dessus (`top`) et au-dessous (`below`) des boutons d'ajout */
export function homeCards(state: HomeState): { top: HomeCard[]; below: HomeCard[] } {
  const s: Seen = { ...state, day: dayKey(state.now) }, { data, sports, now } = s
  const tickets = ticketsNow(data.tickets, [...sports, ...data.events], now)
  // Un départ dans les 3 h passe avant le match en direct ; une fois le billet utilisé, c'est l'inverse
  const near = (t: Ticket) => { const left = ticketStart(t).getTime() - now.getTime(); return left > 0 && left <= 3 * HOUR }
  const card = (ticket: Ticket): HomeCard => ({ id: 'billet', ticket })
  const big: HomeCard[] = [...tickets.filter(near).map(card), ...(liveEvent(sports, now) ? [{ id: 'direct' } as const] : []), ...tickets.filter((t) => !near(t)).map(card)]
  return {
    top: [...big.slice(0, 1), ...(s.asked ? [{ id: 'demandes' } as const] : [])],
    below: [...big.slice(1), ...BELOW.flatMap((f) => f(s)).filter((c) => !!c)],
  }
}
