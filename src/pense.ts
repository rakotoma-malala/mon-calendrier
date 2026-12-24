// ---------------------------------------------------------------------------
// Pense-bête : choses à refaire, papiers, cadeaux, dettes. Règles pures (testées), et la liste de ce qui
// remonte sur l'accueil (`reminders`). Écriture : `useCollection`.
// ---------------------------------------------------------------------------
import type { AgendaItem } from './agenda'
import type { AppData, Chore, Debt, Gift, Paper, UserEvent, Wish } from './types'
import { dailyLeft, euros, monthSummary } from './budget/logic'
import { addDays, dayKey, daysBetween, keyToDate, since, span, until } from './dates'
import { repeatDays, shiftIso } from './repeat'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

// --- « Ça fait combien de temps ? » ---------------------------------------

export const CHORE_IDEAS: [name: string, every: number][] = [
  ['💇 Coiffeur', 35], ['🛏️ Changer les draps', 14], ['🪥 Brosse à dents', 90], ['🦷 Dentiste', 365], ['🧺 Laver les serviettes', 7], ['👟 Nettoyer les sneakers', 30], ['👓 Ophtalmo', 730],
]
export const EVERY: [days: number, label: string][] = [
  [7, 'toutes les semaines'], [14, 'toutes les 2 semaines'], [21, 'toutes les 3 semaines'], [30, 'tous les mois'], [35, 'toutes les 5 semaines'], [60, 'tous les 2 mois'],
  [90, 'tous les 3 mois'], [180, 'tous les 6 mois'], [365, 'tous les ans'], [730, 'tous les 2 ans'],
]

export function choreState(c: Chore, day: string) {
  const last = c.done.at(-1)
  const left = last && c.every ? c.every - daysBetween(last, day) : undefined
  // Rythme réel, dès 3 fois notées
  const pace = c.done.length >= 3 ? Math.round(daysBetween(c.done[0], last!) / (c.done.length - 1)) : undefined
  return {
    last, due: left !== undefined && left <= 0, left,
    label: last ? since(last, day) : 'jamais noté',
    next: left === undefined ? undefined : left > 0 ? `à refaire dans ${span(left)}` : left === 0 ? 'c’est le moment' : `${span(left)} de retard`,
    pace: pace ? `en moyenne ${span(pace)} entre deux` : undefined,
  }
}
/** Note un jour fait (une fois par jour), 30 dernières fois gardées */
export const doneOn = (c: Chore, day: string): string[] => [...new Set([...c.done, day])].sort().slice(-30)

// --- Papiers et échéances --------------------------------------------------

/** Type → prévenir combien de jours avant (refaire un passeport prend des mois) */
export const PAPER_IDEAS: [name: string, before: number][] = [
  ['Passeport', 180], ['Carte d’identité', 180], ['Assurance', 60], ['Fin d’engagement', 30], ['Garantie', 30], ['Contrôle technique', 30],
]
export const BEFORE: [days: number, label: string][] = [[7, '1 semaine avant'], [30, '1 mois avant'], [60, '2 mois avant'], [90, '3 mois avant'], [180, '6 mois avant']]

export function paperState(p: Paper, day: string) {
  const left = daysBetween(day, p.due)
  return { left, soon: left <= p.before, late: left < 0, label: left < 0 ? `passé ${since(p.due, day)}` : until(p.due, day) }
}
/** Papier derrière un élément d'agenda (`paper-<id>`) */
export const paperOf = (papers: Paper[], itemId: string) => papers.find((p) => `paper-${p.id}` === itemId)

/** Dans l'agenda : le jour de l'échéance, toute la journée, jamais publié */
export const paperItems = (papers: Paper[]): AgendaItem[] =>
  papers.map((p) => ({ id: `paper-${p.id}`, section: 'pense', title: `📄 ${p.name}`, start: new Date(`${p.due}T00:00`).toISOString(), allDay: true, detail: ['Échéance', p.note].filter(Boolean).join(' · ') }))

// --- Cadeaux ---------------------------------------------------------------

const BIRTHDAY = /anniv|🎂/i
/** « Anniversaire de Léa » → « Léa » */
export const personOf = (title: string) => title.replace(/🎂/gu, '').replace(/^\s*anniv(ersaire)?['’.]?\s*(de la |de l['’]|du |des |de |d['’])?/i, '').trim()

export interface Birthday { id: string; title: string; who: string; day: string; days: number; /** Âge fêté ce jour-là, si l'année de naissance est connue */ age?: number }
/** Prochains anniversaires (événements perso qui reviennent tous les ans), du plus proche au plus loin */
export function birthdays(events: UserEvent[], day: string): Birthday[] {
  const end = dayKey(addDays(keyToDate(day), 366))
  return events.filter((e) => e.repeat === 'an' && (e.allDay || BIRTHDAY.test(e.title))).flatMap((e) => {
    const next = repeatDays(e, day, end)[0]
    const age = next && e.born ? Number(next.slice(0, 4)) - e.born : 0
    return next ? [{ id: e.id, title: e.title, who: personOf(e.title), day: next, days: daysBetween(day, next), ...(age > 0 ? { age } : {}) }] : []
  }).sort((a, b) => a.days - b.days)
}
/** Chaque mot du prénom noté se retrouve dans l'anniversaire (« Léa » ↔ « Anniversaire de Léa M. ») */
export function isFor(who: string, title: string) {
  const words = plain(title).split(/[^\p{L}\p{N}]+/u), mine = plain(who).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  return mine.length > 0 && mine.every((w) => words.includes(w))
}

export interface Birth { /** AAAA-MM-JJ d'où partent les anniversaires */ day: string; born?: number }
/** Année de départ quand celle de naissance n'est pas connue : passée, et bissextile (29 février) */
const NO_YEAR = 2024
/** Saisie au pavé numérique : « 0201 » → « 02/01 », « 02011998 » → « 02/01/1998 » */
export function birthMask(text: string) {
  const n = text.replace(/(^|\D)(\d)(?=\/)/g, '$10$2').replace(/\D/g, '').slice(0, 8)
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/')
}
/** « 02/01 » ou « 02/01/1998 » ; date impossible ou pas finie : rien */
export function parseBirth(text: string, today: string): Birth | undefined {
  const m = /^(\d\d)\/(\d\d)(?:\/(\d{4}))?$/.exec(text)
  if (!m) return undefined
  const born = m[3] ? Number(m[3]) : undefined, day = `${born ?? NO_YEAR}-${m[2]}-${m[1]}`
  const d = new Date(`${day}T00:00`)
  if (Number.isNaN(d.getTime()) || dayKey(d) !== day || (born && (born < 1900 || day > today))) return undefined
  return born ? { day, born } : { day }
}
/** Date déjà enregistrée, telle qu'on la saisit */
export function birthText(e: UserEvent) {
  const [, m, d] = dayKey(new Date(e.start)).split('-')
  return `${d}/${m}${e.born ? `/${e.born}` : ''}`
}

export const birthdayEvent = (id: string, who: string, { day, born }: Birth): UserEvent => ({
  id, section: 'sorties', title: `🎂 Anniversaire ${who.trim()}`, repeat: 'an', allDay: true, ...(born ? { born } : {}),
  start: new Date(`${day}T00:00`).toISOString(), end: new Date(`${day}T23:59`).toISOString(),
})
/** Prénom ou date changés : l'heure, la note et un titre écrit à la main (« Anniv de Léa ») restent */
export function editBirthday(e: UserEvent, who: string, b: Birth): UserEvent {
  const n = daysBetween(dayKey(new Date(e.start)), b.day)
  return { ...e, title: who.trim() === personOf(e.title) ? e.title : `🎂 Anniversaire ${who.trim()}`, start: shiftIso(e.start, n), end: e.end && shiftIso(e.end, n), born: b.born, skip: undefined }
}

// --- Qui doit quoi ---------------------------------------------------------

export const debtLabel = (d: Pick<Debt, 'who' | 'mine'>) => (d.mine ? `Tu dois à ${d.who}` : `${d.who} te doit`)
/** Total des lignes pas encore remboursées, dans chaque sens */
export const debtTotals = (debts: Debt[]) => {
  const open = debts.filter((d) => !d.settledAt)
  const sum = (mine: boolean) => open.filter((d) => d.mine === mine).reduce((n, d) => n + d.amount, 0)
  return { toMe: sum(false), byMe: sum(true) }
}

/** Prénoms à proposer : ceux des dettes d'abord, puis les cadeaux, puis les anniversaires */
export const knownPeople = (d: Pick<AppData, 'debts' | 'gifts' | 'events'>, day: string) => {
  const names = [...[...d.debts].reverse().map((x) => x.who), ...d.gifts.map((g) => g.who), ...birthdays(d.events, day).map((b) => b.who)].map((n) => n.trim()).filter(Boolean)
  return names.filter((n, i) => names.findIndex((x) => plain(x) === plain(n)) === i)
}

// --- Envies d'achat --------------------------------------------------------

/** Deux semaines à froid avant de reposer la question */
export const COOL_OFF = 14
export const askLater = (day: string, n = COOL_OFF) => dayKey(addDays(keyToDate(day), n))
export const wishDue = (w: Wish, day: string) => !w.decided && w.askAt <= day
/** Ce qu'il reste ce mois-ci, dépenses prévues déduites ; undefined sans revenu connu */
export const leftThisMonth = (d: Pick<AppData, 'transactions' | 'recurrings'>, day: string) => dailyLeft(monthSummary(day.slice(0, 7), d.transactions, d.recurrings, day), day)?.left
/** « 220 €, il te reste 340 € ce mois-ci » */
export const wishDetail = (w: Wish, left: number | undefined) =>
  [w.price && euros(w.price), left !== undefined && (left > 0 ? `il te reste ${euros(left)} ce mois-ci` : 'plus rien de prévu dans le budget ce mois-ci')].filter(Boolean).join(', ')

// --- Ce qui remonte sur l'accueil -----------------------------------------

export interface Reminder { id: string; kind: 'refaire' | 'papiers' | 'cadeaux' | 'envies' | 'valises'; title: string; detail: string; late?: boolean }

type ReminderData = Pick<AppData, 'chores' | 'papers' | 'gifts' | 'events'> & Partial<Pick<AppData, 'wishes' | 'trips' | 'transactions' | 'recurrings'>>

export function reminders(d: ReminderData, day: string): Reminder[] {
  const gift = (b: Birthday): Reminder[] => {
    const mine = d.gifts.filter((g: Gift) => isFor(g.who, b.title))
    // Cadeau déjà offert ces dernières semaines : plus rien à rappeler
    if (b.days > 14 || (!BIRTHDAY.test(b.title) && !mine.length) || mine.some((g) => g.givenAt && daysBetween(g.givenAt, day) <= 45)) return []
    const ideas = mine.filter((g) => !g.givenAt).map((g) => g.idea)
    return [{ id: b.id, kind: 'cadeaux', title: `🎁 ${b.title.replace(/🎂\s*/gu, '')} ${until(b.day, day)}`, detail: [b.age && `${b.age} ans`, ideas.length ? `Tes idées : ${ideas.join(', ')}` : 'Aucune idée notée pour l’instant'].filter(Boolean).join(' · ') }]
  }
  const wishes = (d.wishes ?? []).filter((w) => wishDue(w, day))
  const left = wishes.length ? leftThisMonth({ transactions: d.transactions ?? [], recurrings: d.recurrings ?? [] }, day) : undefined
  return [
    ...(d.trips ?? []).filter((t) => t.from >= day && daysBetween(day, t.from) <= 3).flatMap((t): Reminder[] => {
      const n = t.items.filter((x) => !x.done).length
      return n ? [{ id: t.id, kind: 'valises', title: `🧳 ${t.name} ${until(t.from, day)}`, detail: `Encore ${n} chose${n > 1 ? 's' : ''} à mettre dans la valise` }] : []
    }),
    ...d.papers.map((p) => ({ p, s: paperState(p, day) })).filter((x) => x.s.soon).sort((a, b) => a.s.left - b.s.left)
      .map(({ p, s }): Reminder => ({ id: p.id, kind: 'papiers', title: `📄 ${p.name}`, detail: s.late ? `Date passée ${since(p.due, day)}` : `Échéance ${s.label}`, late: s.late })),
    ...birthdays(d.events, day).flatMap(gift),
    ...wishes.map((w): Reminder => ({ id: w.id, kind: 'envies', title: `💭 ${w.name}, toujours envie ?`, detail: wishDetail(w, left) || `Noté ${since(w.addedAt, day)}` })),
    ...d.chores.map((c) => ({ c, s: choreState(c, day) })).filter((x) => x.s.due).sort((a, b) => a.s.left! - b.s.left!)
      .map(({ c, s }): Reminder => ({ id: c.id, kind: 'refaire', title: c.name, detail: `Dernière fois ${s.label}` })),
  ]
}
