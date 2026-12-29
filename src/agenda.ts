import type { WorkTask, Recurring, SectionId, SportEvent, Ticket, Transaction, UserEvent } from './types'
import { CINEMA_TAG } from './types'
import { euros, upcomingOccurrences } from './budget/logic'
import { addDays, dayKey, keyToDate } from './dates'
import { repeatLabel } from './repeat'
import { withTickets } from './tickets'
import { leaveLabel } from './travel'
import { sessionItems } from './weekend'

/** Ce qu'est une ligne de l'agenda. `presence` = journée type, congé, férié : un fond, pas un « événement » */
export type ItemKind = 'perso' | 'tache' | 'reunion' | 'billet' | 'match' | 'cine' | 'episode' | 'papier' | 'budget' | 'presence'

/** Morceaux du détail d'une ligne. Une source les donne séparés, seul `detailOf` les assemble : aucun écran ne redécoupe le texte */
export interface Bits {
  /** « jusqu'à 18:00 », le dernier jour d'un événement sur plusieurs jours (remplace `when`) */
  until?: string
  /** « 🚗 Pars à 19:10 », posé par `buildAgenda` d'après `travel` */
  leave?: string
  ticket?: string
  when?: string
  repeat?: string
  tag?: string
  competition?: string
  result?: string
  info?: string
}
const ORDER: (keyof Bits)[] = ['until', 'leave', 'ticket', 'when', 'repeat', 'tag', 'competition', 'result', 'info']
export const detailOf = (b: Bits = {}, without: (keyof Bits)[] = []) => ORDER.filter((k) => !without.includes(k)).map((k) => b[k]).filter(Boolean).join(' · ') || undefined

export interface AgendaItem {
  id: string
  kind: ItemKind
  section: SectionId
  title: string
  start: string
  bits?: Bits
  /** `bits` assemblés par `buildAgenda` */
  detail?: string
  allDay?: boolean
  /** Congé d'une moitié de journée seulement : ce jour-là n'est pas un jour de repos */
  half?: true
  end?: string
  /** Tâche cochée */
  done?: boolean
  /** Temps de trajet, en minutes */
  travel?: number
  /** Mode sans spoil : il y a un résultat, caché */
  veiled?: true
  /** Qualifs ou sprint : l'id de la course du week-end */
  of?: string
  /** Onglet de la section à ouvrir au toucher */
  sub?: string
  /** Ce que voient les personnes du lien partagé (absent = libre, rien n'est publié) */
  dispo?: 'busy' | 'maybe'
}

/** Ce qui remplit ta journée. Un match à la télé, un épisode ou une échéance n'en font pas partie */
export const isPlan = (i: Pick<AgendaItem, 'kind'>) => i.kind === 'perso' || i.kind === 'tache' || i.kind === 'reunion' || i.kind === 'billet'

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
  /** Éléments déjà calculés (travail, papiers, épisodes) */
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

/** La compétition sans l'étiquette déjà affichée devant : « F1 » et pas « F1 · F1 » */
const afterTag = (s: SportEvent) => (s.tag && `${s.competition} · `.startsWith(`${s.tag} · `) ? s.competition.slice(s.tag.length + 3) : s.competition)

export function buildAgenda({ events = [], sports = [], tasks = [], extra = [], tickets = [], budget }: AgendaSources): Agenda {
  const items: AgendaItem[] = withTickets([
    ...events.map((e): AgendaItem => ({
      id: e.id, kind: 'perso', section: e.section, title: e.title, start: e.start, end: e.end, allDay: e.allDay, travel: e.travel,
      // Un anniversaire (toute la journée, chaque année) ne rend pas occupé
      dispo: e.section === 'sorties' && !(e.repeat === 'an' && e.allDay) ? persoDispo(e.title) : undefined,
      bits: { when: rangeLabel(e), repeat: e.repeat && `🔁 ${repeatLabel(e)}`, info: e.note },
    })),
    ...sports.map((s): AgendaItem => ({
      id: s.id, kind: s.tag === CINEMA_TAG ? 'cine' : 'match', section: s.section, title: s.title, start: s.start, ...(s.noTime ? { allDay: true } : {}), ...(s.veiled ? { veiled: true } : {}),
      bits: { tag: s.tag, competition: afterTag(s), result: s.veiled ? '🙈 Résultat caché' : s.result, info: s.noTime ? 'heure pas encore publiée' : undefined },
    })),
    ...sports.flatMap(sessionItems),
    ...tasks.map((t): AgendaItem => ({
      id: t.id, kind: 'tache', section: 'travail', title: t.text, done: t.done,
      start: `${t.date}T${t.start ?? '00:00'}`, end: t.start && t.end ? `${t.date}T${t.end}` : undefined, allDay: !t.start,
      bits: { when: t.start && t.end ? `${t.start} → ${t.end}` : undefined, info: t.note },
    })),
    ...extra,
    ...(budget ? budgetItems(budget.transactions, budget.recurrings, budget.today, budget.until) : []),
  ], tickets).map((i) => { const go = leaveLabel(i); return go ? { ...i, bits: { ...i.bits, leave: `🚗 ${go}` } } : i }).map((i) => ({ ...i, detail: detailOf(i.bits) })).sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())

  const index = indexByDay(items)
  const known = new Map<string, AgendaDay>()
  const day = (key: string) => {
    const d = known.get(key) ?? compute(key)
    known.set(key, d)
    return d
  }
  const compute = (key: string): AgendaDay => {
    const all = index.get(key) ?? []
    const rest = all.filter((i) => i.kind !== 'cine'), cinema = all.filter((i) => i.kind === 'cine')
    // Événement sur plusieurs jours avec heures : le dernier jour, il occupe la frise de minuit à sa fin
    // (ex. « Journée Strasbourg » jusqu'au 23 à 18:00) ; les jours entiers du milieu restent « toute la journée ».
    const endsHere = (i: AgendaItem) => !i.allDay && !!i.end && dayOfIso(i.start) < key && dayOfIso(i.end) === key && new Date(i.end).getHours() + new Date(i.end).getMinutes() > 0
    const clipped = rest.map((i) => (endsHere(i) ? { ...i, start: `${key}T00:00`, detail: detailOf({ ...i.bits, until: `jusqu’à ${fmtT(i.end!)}` }, ['when', 'leave']) } : i))
    const allDay = clipped.filter((i) => i.allDay || dayOfIso(i.start) !== key)
    const timed = clipped.filter((i) => !allDay.includes(i))
    return { allDay, timed, presence: timed.filter((i) => i.kind === 'presence'), events: timed.filter((i) => i.kind !== 'presence'), cinema, all: [...allDay, ...timed, ...cinema] }
  }
  /** « Toute la journée » dure jusqu'à minuit : pas finie le jour même */
  const isOver = (i: AgendaItem, now = new Date()) => (i.allDay ? lastDay(i) < dayKey(now) : new Date(i.end ?? i.start) < now)
  return {
    items,
    day,
    isOver,
    upcoming: (now = new Date()) => items.filter((i) => i.kind !== 'presence' && !isOver(i, now)),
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
      id: t.id, kind: 'budget' as const, section: 'budget' as const, start: at(t.date), allDay: true,
      title: `${sign(t.kind)}${euros(t.amount)} · ${t.label}`,
      bits: { info: [t.category, t.recurringId && '🔁 récurrent', t.date > todayKey && 'prévu'].filter(Boolean).join(' · ') },
    })),
    ...upcomingOccurrences(recs, txs, todayKey, until).map(({ r, date }) => ({
      id: `${r.id}|${date}`, kind: 'budget' as const, section: 'budget' as const, start: at(date), allDay: true,
      title: `${sign(r.kind)}${euros(r.amount)} · ${r.label}`, bits: { info: `${r.category} · 🔁 prévu` },
    })),
  ]
}
