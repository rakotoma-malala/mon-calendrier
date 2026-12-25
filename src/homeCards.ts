// ---------------------------------------------------------------------------
// Quelles cartes sur l'accueil, et dans quel ordre : seul endroit qui le décide (les cartes ne font qu'afficher).
// En haut : une seule grande carte (billet qui approche, direct du PSG ou d'un GP, sinon la prochaine chose : `NextUp`) et les
// demandes de RDV, qui attendent une réponse. Tout le reste est une ligne fine de « À voir » (`Nudge`), sous la journée,
// dans l'ordre choisi (`data.layout`). Nouvelle ligne = une entrée dans `BELOW`.
// ---------------------------------------------------------------------------
import type { AppData, Media, Poll, Prediction, SportEvent, Ticket, UserEvent } from './types'
import { dayKey, daysBetween } from './dates'
import { yearSeason, yearToTell } from './monthRecap'
import { reminders, type Reminder } from './pense'
import { openPolls } from './poll'
import { isBack, sequelOf } from './progress'
import { nextToPredict } from './predictions'
import { verdict } from './scoring'
import { diaryTime } from './diary'
import { liveEvents } from './special'
import { backupDue } from './storage'
import { ticketsNow, ticketStart } from './tickets'
import { toCelebrate, type Trophy } from './trophies'
import { weekMoment } from './week'
import { yearAgo, type Souvenir } from './yearAgo'
import { outfit } from './wardrobe'
import { wornOn } from './perfumes/log'

export type HomeCard =
  | { id: 'demandes' } | { id: 'semaine' } | { id: 'sauvegarde' } | { id: 'tenue' } | { id: 'mot' }
  | { id: 'direct'; event: SportEvent }
  | { id: 'billet'; ticket: Ticket }
  /** À donner (`next`), sinon le verdict du dernier (`done`) */
  | { id: 'prono'; next?: SportEvent; done?: Prediction }
  | { id: 'sondage'; poll: Poll }
  | { id: 'trophees'; won: Trophy[] }
  | { id: 'bilan'; year: number }
  /** `left` : jours restants, 0 = aujourd'hui */
  | { id: 'rebours'; event: UserEvent; left: number }
  | { id: 'rappels'; list: Reminder[] }
  /** Une suite qui vient de sortir (`back`), ou les séries en cours (`watching`) */
  | { id: 'serie'; back?: Media; watching?: Media[] }
  | { id: 'courses'; names: string[] }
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

/** En haut (les demandes de RDV aussi, mais elles ne se masquent pas : quelqu'un attend une réponse) */
export const TOP = { billet: '🎟️ Billet du jour', direct: '🔴 PSG et F1 en direct', phrase: '✍️ Une phrase et c’est noté' } as const
type TopId = Exclude<keyof typeof TOP, 'phrase'> | 'demandes'
type BelowId = Exclude<HomeCard['id'], TopId>

/** « À voir », dans l'ordre d'origine (ce qui presse d'abord : seules les premières lignes sont dépliées). `label` : son nom dans « Personnaliser l'accueil » */
const BELOW: { [K in BelowId]: { label: string; make: (s: Seen) => (Extract<HomeCard, { id: K }> | false | undefined)[] } } = {
  tenue: {
    label: '👟 Tenue proposée le matin',
    make: ({ data, day, now }) => [now.getHours() >= 5 && now.getHours() < 13 && !wornOn(data.wearLog, day) && outfit(data.wears, data.wearLog, day).length > 1 && { id: 'tenue' }],
  },
  prono: {
    label: '🔮 Pronos',
    make: ({ data, sports, now }) => {
      const next = nextToPredict(sports, now, 36)
      if (next && !data.predictions.some((p) => p.id === next.id)) return [{ id: 'prono', next }]
      const done = data.predictions.filter((p) => p.result && verdict(p) && now.getTime() - new Date(p.start).getTime() < 36 * HOUR).sort((a, b) => b.start.localeCompare(a.start))[0]
      return [done && { id: 'prono', done }]
    },
  },
  mot: { label: '📝 Mot du jour, le soir', make: ({ data, now }) => [diaryTime(data.diary, now) && { id: 'mot' }] },
  semaine: { label: '🗓️ Semaine à venir', make: ({ now }) => [weekMoment(now) && { id: 'semaine' }] },
  // Affichée une fois qu'il y a une réponse (les votes sont lus sur le serveur par la carte)
  sondage: { label: '🗳️ Sondages en cours', make: ({ data, now }) => openPolls(data.polls, now).slice(0, 2).map((poll) => ({ id: 'sondage', poll })) },
  rappels: { label: '🗒️ Pense-bête', make: ({ data, day }) => { const list = reminders(data, day); return [list.length > 0 && { id: 'rappels', list }] } },
  serie: {
    label: '📺 Séries en cours et suites sorties',
    make: ({ data, day }) => {
      const watching = data.medias.filter((m) => m.kind === 'serie' && m.status === 'en-cours')
      // Une suite est une nouveauté pendant deux semaines ; après, elle attend dans sa section
      const fresh = data.medias.filter((m) => { const out = sequelOf(m)?.day; return isBack(m, day) && !!out && daysBetween(out, day) <= 14 })
      return [...fresh.map((back) => ({ id: 'serie' as const, back })), watching.length > 0 && { id: 'serie', watching }]
    },
  },
  rebours: {
    label: '⏱️ Comptes à rebours',
    make: ({ data, day }) => data.events.filter((e) => e.countdown && !e.repeat).map((event) => ({ id: 'rebours' as const, event, left: daysBetween(day, dayKey(new Date(event.start))) }))
      .filter((x) => x.left >= 0).sort((a, b) => a.left - b.left || a.event.start.localeCompare(b.event.start)),
  },
  courses: { label: '🛒 Courses à faire', make: ({ data }) => { const names = data.shopping.filter((x) => !x.done).map((x) => x.name); return [names.length > 0 && { id: 'courses', names }] } },
  trophees: { label: '🏆 Trophées débloqués', make: ({ data }) => { const won = toCelebrate(data); return [won.length > 0 && { id: 'trophees', won }] } },
  bilan: { label: '🏁 Bilan de l’année', make: ({ data, day }) => [yearSeason(day) && data.yearSeen !== yearToTell(day) && { id: 'bilan', year: yearToTell(day) }] },
  sauvegarde: {
    label: '💾 Rappel de sauvegarde',
    make: ({ data, backup, day }) => {
      const used = data.events.length + data.tasks.length + data.transactions.length + data.perfumes.length > 0
      return [used && backupDue(backup.last, backup.snoozed, day) && { id: 'sauvegarde' }]
    },
  },
  souvenir: { label: '📸 Souvenir', make: ({ data, day }) => { const memory = yearAgo(data, day); return [memory && { id: 'souvenir', memory }] } },
}
const ALL = Object.keys(BELOW) as BelowId[]
export const cardLabel = (id: BelowId) => BELOW[id].label

/** L'ordre choisi ; une carte arrivée depuis (mise à jour de l'app) garde sa place d'origine, après sa voisine */
export function cardOrder(chosen: string[] = []): BelowId[] {
  const out = [...new Set(chosen)].filter((k): k is BelowId => (ALL as string[]).includes(k))
  ALL.forEach((k, i) => {
    if (out.includes(k)) return
    const before = ALL.slice(0, i).reverse().find((x) => out.includes(x))
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, k)
  })
  return out
}

/** Ce qui se montre en haut (`top`), en grand sous la journée (`wide` : un deuxième billet ou direct) et en lignes dans « À voir » (`below`) */
export function homeCards(state: HomeState): { top: HomeCard[]; /** Le champ « une phrase » */ phrase: boolean; wide: HomeCard[]; below: HomeCard[] } {
  const s: Seen = { ...state, day: dayKey(state.now) }, { data, sports, now } = s
  const shown = (id: string) => !data.layout?.hide.includes(id)
  const tickets = shown('billet') ? ticketsNow(data.tickets, [...sports, ...data.events], now) : []
  // Un départ dans les 3 h passe avant le match en direct ; une fois le billet utilisé, c'est l'inverse
  const near = (t: Ticket) => { const left = ticketStart(t).getTime() - now.getTime(); return left > 0 && left <= 3 * HOUR }
  const card = (ticket: Ticket): HomeCard => ({ id: 'billet', ticket })
  const big: HomeCard[] = [...tickets.filter(near).map(card), ...(shown('direct') ? liveEvents(sports, now).map((event): HomeCard => ({ id: 'direct', event })) : []), ...tickets.filter((t) => !near(t)).map(card)]
  return {
    phrase: shown('phrase'),
    top: [...big.slice(0, 1), ...(s.asked ? [{ id: 'demandes' } as const] : [])],
    wide: big.slice(1),
    below: cardOrder(data.layout?.order).filter(shown).flatMap((k) => BELOW[k].make(s) as (HomeCard | false | undefined)[]).filter((c) => !!c),
  }
}
