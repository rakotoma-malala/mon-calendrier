import type { WorkTask, Recurring, SectionId, SportEvent, Ticket, Transaction, UserEvent } from './types'
import { CINEMA_TAG } from './types'
import { euros, upcomingOccurrences } from './budget/logic'
import { addDays, dayKey, keyToDate } from './dates'
import { repeatLabel } from './repeat'
import { withTickets } from './tickets'

/** Élément affiché dans le calendrier : événement perso ou match/course */
export interface AgendaItem {
  id: string
  section: SectionId
  title: string
  start: string
  detail?: string
  allDay?: boolean
  end?: string
  /** Présence au travail (journée type, congé, férié) : pas un « événement » */
  presence?: boolean
  /** Sortie ciné : regroupée à part sur l'accueil */
  cinema?: boolean
  /** Ce que voient les personnes du lien partagé (absent = libre, rien n'est publié) */
  dispo?: 'busy' | 'maybe'
}

const fmtD = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const fmtT = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Événement perso : « maybe » dans le titre → publié « peut-être libre », sinon occupé */
export const persoDispo = (title: string): 'busy' | 'maybe' => (/\bmaybe\b/i.test(title) ? 'maybe' : 'busy')

/** « jusqu'au 18 déc. », « → 18:00 », « → 18 déc. 10:00 » */
export function rangeLabel(e: { start: string; end?: string; allDay?: boolean }) {
  if (!e.end) return e.allDay ? 'Toute la journée' : ''
  const sameDay = dayOfIso(e.start) === lastDay(e)
  if (e.allDay) return sameDay ? 'Toute la journée' : `Du ${fmtD(e.start)} au ${fmtD(e.end)}`
  return sameDay ? `${fmtT(e.start)} → ${fmtT(e.end)}` : `→ ${fmtD(e.end)} ${fmtT(e.end)}`
}

// ---------------------------------------------------------------------------
// Agenda : tout ce qui se passe, jour par jour. Seul endroit qui décide si un élément
// « tombe » un jour donné (événements sur plusieurs jours, budget, journée entière).
// ---------------------------------------------------------------------------

export interface AgendaSources {
  events?: UserEvent[]
  sports?: SportEvent[]
  tasks?: WorkTask[]
  /** Éléments déjà calculés (travail) */
  extra?: AgendaItem[]
  /** Billets : accrochés à leur événement, ou sur leur propre ligne */
  tickets?: Ticket[]
  /** Budget : notés + échéances récurrentes jusqu'à `until` (AAAA-MM-JJ) */
  budget?: { transactions: Transaction[]; recurrings: Recurring[]; today: string; until: string }
}

export interface AgendaDay {
  /** Toute la journée, ou commencé un jour précédent : à afficher en bandeau */
  allDay: AgendaItem[]
  /** Avec une heure, commence ce jour-là */
  timed: AgendaItem[]
  /** Parmi `timed` : présence au travail (journée 9h–18h, télétravail), un fond plutôt qu'un événement */
  presence: AgendaItem[]
  /** Parmi `timed` : les vrais événements (tout sauf la présence) */
  events: AgendaItem[]
  /** Sorties ciné du jour, exclues de `allDay`, `timed` et `events` */
  cinema: AgendaItem[]
  all: AgendaItem[]
}

export interface Agenda {
  items: AgendaItem[]
  day(key: string): AgendaDay
  /** Pas encore terminé (fin, sinon début, après `now`), présence au travail exclue */
  upcoming(now?: Date): AgendaItem[]
  isOver(item: AgendaItem, now?: Date): boolean
  /** Les `n` jours à partir de `from`, seulement ceux qui ont quelque chose */
  days(from: string, n: number): { key: string; day: AgendaDay }[]
}

const dayOfIso = (iso: string) => dayKey(new Date(iso))
/** Dernier jour occupé : une fin à minuit pile appartient à la veille (« 20:30 → 00:00 »), pas au lendemain */
const lastDay = (e: { start: string; end?: string }) => (e.end && new Date(e.end) > new Date(e.start) ? dayKey(new Date(new Date(e.end).getTime() - 1)) : dayOfIso(e.start))

/** Jour → éléments qui le touchent, calculé une fois (le calendrier lit 42 jours d'un coup) */
function indexByDay(items: AgendaItem[]) {
  const index = new Map<string, AgendaItem[]>()
  for (const i of items) {
    const a = dayOfIso(i.start)
    const b = lastDay(i)
    for (let k = a; ; k = dayKey(addDays(keyToDate(k), 1))) {
      const l = index.get(k)
      if (l) l.push(i)
      else index.set(k, [i])
      if (k >= b) break
    }
  }
  return index
}

export function buildAgenda({ events = [], sports = [], tasks = [], extra = [], tickets = [], budget }: AgendaSources): Agenda {
  const items: AgendaItem[] = withTickets([
    ...events.map((e) => ({
      id: e.id, section: e.section, title: e.title, start: e.start, end: e.end, allDay: e.allDay,
      // Un anniversaire (toute la journée, chaque année) ne rend pas occupé
      dispo: e.section === 'sorties' && !(e.repeat === 'an' && e.allDay) ? persoDispo(e.title) : undefined,
      detail: [rangeLabel(e), e.repeat && `🔁 ${repeatLabel(e)}`, e.note].filter(Boolean).join(' · ') || undefined,
    })),
    ...sports.map((s) => ({
      id: s.id, section: s.section, title: s.title, start: s.start,
      cinema: s.tag === CINEMA_TAG || undefined,
      detail: [s.tag, s.competition, s.result].filter(Boolean).join(' · '),
    })),
    ...tasks.map((t) => ({
      id: t.id, section: 'travail' as const, title: `${t.done ? '✅' : '⬜'} ${t.text}`,
      start: `${t.date}T${t.start ?? '00:00'}`, end: t.start && t.end ? `${t.date}T${t.end}` : undefined, allDay: !t.start,
      detail: [t.start && t.end ? `${t.start} → ${t.end}` : '', t.note].filter(Boolean).join(' · ') || undefined,
    })),
    ...extra,
    ...(budget ? budgetItems(budget.transactions, budget.recurrings, budget.today, budget.until) : []),
  ], tickets).sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())

  const index = indexByDay(items)
  const known = new Map<string, AgendaDay>()
  const day = (key: string) => {
    const d = known.get(key) ?? compute(key)
    known.set(key, d)
    return d
  }
  const compute = (key: string): AgendaDay => {
    const all = index.get(key) ?? []
    const rest = all.filter((i) => !i.cinema)
    // Événement sur plusieurs jours avec heures : le dernier jour, il occupe la frise de minuit à sa fin
    // (ex. « Journée Strasbourg » jusqu'au 23 à 18:00) ; les jours entiers du milieu restent « toute la journée ».
    const endsHere = (i: AgendaItem) => !i.allDay && !!i.end && dayOfIso(i.start) < key && dayOfIso(i.end) === key && new Date(i.end).getHours() + new Date(i.end).getMinutes() > 0
    const clipped = rest.map((i) => (endsHere(i) ? { ...i, start: `${key}T00:00`, detail: [`jusqu'à ${new Date(i.end!).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`, i.detail?.split(' · ').slice(1).join(' · ')].filter(Boolean).join(' · ') } : i))
    const allDay = clipped.filter((i) => i.allDay || dayOfIso(i.start) !== key)
    const timed = clipped.filter((i) => !allDay.includes(i))
    return { allDay, timed, presence: timed.filter((i) => i.presence), events: timed.filter((i) => !i.presence), cinema: all.filter((i) => i.cinema), all: [...allDay, ...timed, ...all.filter((i) => i.cinema)] }
  }
  const isOver = (i: AgendaItem, now = new Date()) => new Date(i.end ?? i.start) < now
  return {
    items,
    day,
    isOver,
    upcoming: (now = new Date()) => items.filter((i) => !i.presence && !isOver(i, now)),
    days: (from, n) => Array.from({ length: n }, (_, k) => dayKey(addDays(keyToDate(from), k)))
      .map((key) => ({ key, day: day(key) }))
      .filter((d) => d.day.all.length),
  }
}

/** Budget dans l'agenda : dépenses/revenus notés + échéances récurrentes à venir */
function budgetItems(txs: Transaction[], recs: Recurring[], todayKey: string, until: string): AgendaItem[] {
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
