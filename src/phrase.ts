// ---------------------------------------------------------------------------
// « Une phrase et c'est noté » : comprendre « dîner avec Léa vendredi 20h », « kebab 12 € » ou « lait, œufs ».
// Tout se passe sur le téléphone. L'app montre ce qu'elle a compris et n'enregistre rien sans validation ; le type
// se change d'un appui (`force`), et la date suit : « vendredi » est à venir pour un dîner, passé pour une dépense.
// ---------------------------------------------------------------------------
import { guessCategory, INCOME_SOURCES } from './budget/logic'
import { budgetOps } from './budget/budget'
import { addDays, dayInMonth, dayKey, daysBetween, keyToDate } from './dates'
import { shoppingOps } from './shopping'
import { newTask } from './tasks'
import { tripOn } from './trips'
import type { AppData, Repeat, UserEvent } from './types'

export type PhraseKind = 'perso' | 'tache' | 'depense' | 'courses'
export interface Phrase {
  kind: PhraseKind
  /** Ce qui reste une fois la date, l'heure et le prix enlevés ('' : il manque de quoi il s'agit) */
  title: string
  day: string // AAAA-MM-JJ
  /** Dernier jour, si c'est sur plusieurs jours */
  lastDay?: string
  /** HH:MM ; absent = toute la journée */
  time?: string
  end?: string
  repeat?: Repeat
  amount?: number
  income?: boolean
  /** Articles, si ce sont des courses */
  items: string[]
}

// Même longueur que le texte tapé : une position trouvée ici est valable là-bas
const plain = (s: string) => s.replace(/[\u00c0-\u017f]/g, (c) => c.normalize('NFD')[0]).replace(/[\u00a0\u202f]/g, ' ').replaceAll('’', "'").toLowerCase()

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS = ['janv(?:ier)?', 'fev(?:r|rier)?', 'mars', 'avr(?:il)?', 'mai', 'juin', 'juil(?:let)?', 'aout', 'sept(?:embre)?', 'oct(?:obre)?', 'nov(?:embre)?', 'dec(?:embre)?']
const MONTH = `(${MONTHS.join('|')})\\b\\.?`
const month = (s: string) => MONTHS.findIndex((m) => new RegExp(`^${m}$`).test(s))
/** Un nombre qui n'est pas une heure ni un prix */
const ALONE = '(?!\\d)(?! ?(?:h\\b|h\\d|heures?\\b|:\\d|€|euros?\\b|balles\\b|min\\b))'
const HOUR = '(\\d{1,2}) ?(?:h(?:eures?)?|:)(?: ?(\\d{2}))?(?!\\d)'

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (h?: string, m?: string) => (h !== undefined && +h < 24 && +(m ?? 0) < 60 ? `${pad(+h)}:${pad(+(m ?? 0))}` : undefined)
const later = (time: string, minutes: number) => { const m = (+time.slice(0, 2) * 60 + +time.slice(3) + minutes) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }

const OUT = /^(aller|manger|bruncher|boire|voir|sortir|jouer|courir|feter|danser|partir|visiter|rejoindre|retrouver)\b/
const NOUNS = /^(diner|dejeuner|gouter|souper|papier|cahier|panier|burger|cheeseburger|dossier|atelier|loyer|courrier|poster|poker|premier|dernier|hiver|hier|super|concert)\b/
/** Quelque chose à faire : un verbe à l'infinitif, ou un mot du boulot */
const TODO = /^([a-z]{2,}er|faire|refaire|rendre|prendre|mettre|remettre|ecrire|lire|relire|finir|remplir|repondre|vendre|revoir|tenir|suivre|traduire|construire)\b/
const WORK = /\b(reunion|mails?|client|dossier|rapport|presentation|slides?|devis|facture)\b/
/** Moments de la journée et repas : l'heure proposée quand aucune n'est écrite */
const MOMENTS: [RegExp, string][] = [[/petit[- ]?dej/, '09:00'], [/\bbrunch/, '11:30'], [/\b(dej|dejeuner)\b/, '12:30'], [/\bgouter\b/, '16:30'], [/\bapero/, '19:00'], [/\b(diner|souper|soiree)\b/, '20:00']]

type Day = { day: string; lastDay?: string; repeat?: Repeat } | undefined

/** `usuals` : tes achats habituels ; `force` : type choisi à la main */
export function readPhrase(text: string, now: Date, { usuals = [], force }: { usuals?: string[]; force?: PhraseKind } = {}): Phrase | undefined {
  const raw = text.replace(/\s/g, ' ').trim()
  if (!raw) return undefined
  let hay = plain(raw), left = raw
  /** Cherche, et retire ce qui est trouvé de la phrase (remplacé par des ¦, mêmes positions) */
  const take = (re: RegExp) => {
    const m = re.exec(hay)
    if (m) { const cut = (s: string) => s.slice(0, m.index) + '¦'.repeat(m[0].length) + s.slice(m.index + m[0].length); hay = cut(hay); left = cut(left) }
    return m
  }
  const today = dayKey(now), clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  const plus = (n: number) => dayKey(addDays(keyToDate(today), n))

  // --- Prix ---
  const price = take(/(?:\b(?:a|pour|de) )?(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d{1,2}))? ?(?:€|euros?\b|balles\b)(?: ?(\d{2})\b)?/)
  let amount = price ? Number(`${price[1].replace(/ /g, '')}.${price[2] ?? price[3] ?? 0}`) : undefined

  // --- Type, quand il est écrit ---
  const shop = take(/^(?:il faut )?(?:r?acheter\b|courses?(?: ?:|(?= .*[a-z].*,)))(?: (?:du|de la|des|les?|la)\b| de l')? ?/)
  const todo = !shop && take(/^(?:tache|todo|a faire) ?:? ?/)

  // --- Heure ---
  let time: string | undefined, end: string | undefined
  const range = take(new RegExp(`(?:\\b(?:de|entre) )?\\b${HOUR}(?: a | ?- ?| et | jusqu'a )${HOUR}`)) ?? take(new RegExp(`\\b(?:de|entre) (\\d{1,2})()(?: a | et )${HOUR}`))
  if (range) { time = hm(range[1], range[2]); end = hm(range[3], range[4]) }
  // « de 2h » est une durée, « à partir de 19h » non
  const lasts = take(new RegExp(`\\b(?:pendant${hay.includes('a partir de') ? '' : '|de'}) (?:(\\d) ?h(?:eures?)? ?(\\d{2})?|(\\d{1,3}) ?min(?:utes?)?)\\b`))
  if (!time) {
    const m = take(new RegExp(`(?:\\b(?:a partir de|a|vers|des|pour) )?\\b${HOUR}(?: du (matin|soir))?`))
    if (m) time = hm(m[3] === 'soir' && +m[1] < 12 ? String(+m[1] + 12) : m[1], m[2])
    // « dîner à 8h » : personne ne dîne le matin
    if (m && !m[3] && time && time < '12:00' && /\b(diner|apero|soiree)\b/.test(hay)) time = later(time, 720)
  }
  const noon = !time && take(/(?:\b(?:a|vers|ce) )?\bmidi\b( et demie?)?/)
  if (noon) time = noon[1] ? '12:30' : '12:00'
  const midnight = !time && take(/(?:\b(?:a|vers) )?\bminuit\b/)
  if (midnight) time = '00:00'
  const part = take(/(?:\b(ce|cet|cette|dans|en|le|l'|du|au) ?(?:l')?)?\b(matin|matinee|aprem|apres[- ]?midi|soir)\b/)
  if (part && !time) time = part[2].startsWith('mat') ? '09:00' : part[2] === 'soir' ? '20:00' : '14:00'
  if (!time) time = MOMENTS.find(([re]) => re.test(hay))?.[1]
  if (lasts && time) end ??= later(time, lasts[3] ? +lasts[3] : +lasts[1] * 60 + +(lasts[2] ?? 0))

  // --- Jour ---
  /** « vendredi » : le prochain, sauf pour une dépense, déjà faite */
  const past = force ? force === 'depense' : amount !== undefined
  const side = (k: string) => (past ? k <= today : k >= today)
  const year = now.getFullYear()
  /** Le jour `d` d'un mois proche, s'il existe et convient */
  const near = (d: number, ok: (k: string) => boolean = () => true) =>
    [0, 1, 2, 3].map((i) => dayInMonth(year, now.getMonth() + (past ? -i : i), d)).find((k) => +k.slice(8) === d && side(k) && ok(k))
  /** « 12 janvier » : le prochain ; pour une dépense, le plus proche (un loyer se note à l'avance) */
  const dated = (d: string, m: number, y?: string): string | undefined => {
    const at = (n: number) => { const x = new Date(n, m, +d); return x.getMonth() === m ? dayKey(x) : undefined }
    if (y) return at(+y < 100 ? 2000 + +y : +y)
    const all = Array.from({ length: 6 }, (_, i) => at(year - 1 + i)).filter((k) => !!k) as string[]
    return past ? all.sort((a, b) => Math.abs(daysBetween(today, a)) - Math.abs(daysBetween(today, b)))[0] : all.find((k) => k >= today)
  }
  const on = (day: string | undefined): Day => (day ? { day } : undefined)
  const DATES: [RegExp, (m: RegExpExecArray) => Day][] = [
    [new RegExp(`\\bdu (\\d{1,2})(?:er)?(?: ${MONTH})? au (\\d{1,2})(?:er)? ${MONTH}`), (m) => {
      const to = dated(m[3], month(m[4])), from = to && [-1, 0].map((i) => dated(m[1], month(m[2] ?? m[4]), String(+to.slice(0, 4) + i))).filter((k) => !!k && k <= to).at(-1)
      return from ? { day: from, lastDay: to } : undefined
    }],
    [new RegExp(`(?:\\b(?:le|du) )?(?:\\b(?:${DAYS.join('|')}) )?\\b(\\d{1,2})(?:er)? ${MONTH}(?: (\\d{4}))?`), (m) => on(dated(m[1], month(m[2]), m[3]))],
    [/(?:\ble )?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/, (m) => on(+m[2] >= 1 && +m[2] <= 12 ? dated(m[1], +m[2] - 1, m[3]) : undefined)],
    [/\b(?:ce |le )?week[- ]?end( prochain)?\b/, () => { const n = now.getDay() === 0 ? -1 : 6 - now.getDay(); return { day: plus(Math.max(n, 0)), lastDay: plus(n + 1) } }],
    [/\baujourd'hui\b/, () => ({ day: today })],
    [/\bapres[- ]demain\b/, () => ({ day: plus(2) })], [/\bdemain\b/, () => ({ day: plus(1) })],
    [/\bavant[- ]hier\b/, () => ({ day: plus(-2) })], [/\bhier\b/, () => ({ day: plus(-1) })],
    [/\bdans (\d{1,3}|une?|deux|trois|quatre) (jours?|semaines?|mois)\b/, (m) => {
      const n = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4 }[m[1]] ?? +m[1]
      return { day: m[2] === 'mois' ? dayInMonth(year, now.getMonth() + n, now.getDate()) : plus(m[2].startsWith('sem') ? 7 * n : n) }
    }],
    // « samedi 12 » : le 12, si c'est bien un samedi ; sinon c'est « samedi, 4 personnes »
    [new RegExp(`(?:\\b(?:ce|le) )?\\b(${DAYS.join('|')}) (\\d{1,2})(?:er)?${ALONE}`), (m) => on(near(+m[2], (k) => keyToDate(k).getDay() === DAYS.indexOf(m[1])))],
    [new RegExp(`(?:\\b(tous les|chaque|ce|le) )?\\b(${DAYS.join('|')})s?\\b(?: (prochain|dernier|en huit))?`), (m) => {
      const gap = (DAYS.indexOf(m[2]) - now.getDay() + 7) % 7
      if (m[3] === 'dernier' || (past && !m[3])) return { day: plus(gap ? gap - 7 : m[3] ? -7 : 0) }
      const next = gap || (time && time > clock && !m[3] ? 0 : 7)
      return { day: plus(next + (m[3] === 'en huit' ? 7 : 0)), ...(m[1] === 'tous les' || m[1] === 'chaque' ? { repeat: 'semaine' as const } : {}) }
    }],
    [new RegExp(`\\ble (\\d{1,2})(?:er)?${ALONE}(?= ?(?:$|,|¦|a\\b|pour\\b|avec\\b))`), (m) => on(near(+m[1]))],
  ]
  let when: Day
  for (const [re, make] of DATES) {
    const before = [hay, left] as const, m = take(re)
    when = m ? make(m) : undefined
    if (when) break
    ;[hay, left] = before // « 31/02 » n'existe pas : le texte reste
  }
  const found = when

  // --- Ce qui reste ---
  const tidy = (s: string) => {
    let t = s.replace(/¦+/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,;.])/g, '$1').trim()
    for (let old = ''; old !== t;) { old = t; t = t.replace(/^(?:[àa]|et|vers|pour|[,;:.\-–])(?:\s|$)/i, '').replace(/(?:^|\s)(?:[àa]|au|le|la|pour|de|du|des|d['’]|vers|et|ce|cet|chaque|avant|d['’]ici|[:\-–])$/i, '').replace(/[,;:.]$/, '').trim() }
    return t.charAt(0).toUpperCase() + t.slice(1)
  }
  const free = plain(tidy(left))
  const parts = tidy(left).split(/\s*[,;]\s*|\s+et\s+/i).map((x) => x.replace(/^(?:du|des|de la|de l['’])\s?/i, '')).filter(Boolean)
  const list = parts.length > 1 && parts.every((p) => p.split(' ').length <= 3)
  const verb = TODO.test(free) && !NOUNS.test(free)
  const guess = (): PhraseKind => {
    if (amount !== undefined) return 'depense'
    if (shop) return 'courses'
    if (todo) return 'tache'
    if (OUT.test(free) || /^(rdv|rendez-vous)\b/.test(free)) return 'perso'
    if (found || time) return verb || WORK.test(free) ? 'tache' : 'perso'
    if (verb || WORK.test(free)) return 'tache'
    // « kebab 12 » : un prix sans le dire
    const bare = /^(.+?) (\d{1,4}([.,]\d{1,2})?)$/.exec(free), cat = bare && guessCategory(bare[1], 'depense', [])
    if (cat && (bare[3] || cat !== '🛒 Courses')) return 'depense'
    if (list || usuals.some((u) => plain(u) === free) || free.split(' ').length <= 2) return 'courses'
    return 'perso'
  }
  const kind = force ?? guess()
  let title = tidy(left)
  if (kind === 'depense') {
    title = tidy(tidy(left).replace(/^(?:(?:j['’]ai )?(?:pay[ée]r?|d[ée]pens[ée]r?|achet[ée])\s(?:le |la |les |l['’]|un |une |du |des )?|de |d['’])/i, ''))
    const bare = amount === undefined && /^(.+?) (\d{1,5}(?:[.,]\d{1,2})?)$/.exec(title)
    if (bare) { title = bare[1]; amount = Number(bare[2].replace(',', '.')) }
  }
  const born = kind === 'perso' && /\banniv/.test(free)
  // Une heure seule : aujourd'hui, ou demain si elle est déjà passée
  if (!when) when = { day: time && !range && !midnight && kind !== 'depense' && time <= clock ? plus(1) : today }
  // Samedi minuit : la nuit de samedi à dimanche
  if (midnight) when = { day: dayKey(addDays(keyToDate(when.day), 1)) }
  const spread = kind === 'perso' && when.lastDay && when.lastDay > when.day && !time
  return {
    kind, title, day: when.day, items: kind === 'courses' ? parts : [],
    ...(spread ? { lastDay: when.lastDay } : {}),
    ...((kind === 'perso' || kind === 'tache') && time ? { time, ...(end && end !== time ? { end } : {}) } : {}),
    ...(kind === 'perso' && (when.repeat || (born && found)) ? { repeat: when.repeat ?? 'an' } : {}),
    ...(kind === 'depense' && amount ? { amount } : {}),
    ...(kind === 'depense' && /\b(salaire|paie|prime|rembours\w*|recu)\b/.test(free) ? { income: true } : {}),
  }
}

/** Prêt à enregistrer ? Sinon, ce qu'il manque */
export const missing = (p: Phrase): string | undefined =>
  p.kind === 'courses' ? (p.items.length ? undefined : 'Dis ce qu’il faut acheter.')
    : !p.title ? 'Dis de quoi il s’agit.'
    : p.kind === 'depense' && !p.amount ? 'Il manque le prix, par exemple « 12 € ».' : undefined

export const phraseCategory = (p: Phrase, d: Pick<AppData, 'transactions'>) => guessCategory(p.title, p.income ? 'revenu' : 'depense', d.transactions) ?? (p.income ? INCOME_SOURCES[0] : '📦 Autre')

/** Enregistre ce qui a été compris. `ids` : un par fiche créée, choisis avant (`update` peut rejouer la fonction) */
export function addPhrase(d: AppData, p: Phrase, today: string, ids: string[]): AppData {
  let i = 0
  const id = () => ids[i++]
  if (p.kind === 'courses') return { ...d, ...shoppingOps.add({ shopping: d.shopping, usuals: d.usuals }, p.items.join(', '), id) }
  if (p.kind === 'tache') {
    // Une phrase dit ce qu'il y a à faire : même datée d'aujourd'hui, la tâche n'est pas déjà cochée
    const t = newTask({ date: p.day, text: p.title, start: p.time, end: p.end && p.time && p.end > p.time ? p.end : undefined }, today, id())
    return { ...d, tasks: [...d.tasks, { ...t, done: p.day < today }] }
  }
  if (p.kind === 'depense') {
    const trip = p.income ? undefined : tripOn(d.trips, p.day)?.id
    return { ...d, transactions: budgetOps.saveTx(d, { id: id(), date: p.day, kind: p.income ? 'revenu' : 'depense', amount: p.amount!, label: p.title, category: phraseCategory(p, d), ...(trip ? { trip } : {}) }).transactions }
  }
  return { ...d, events: [...d.events, { id: id(), section: 'sorties', title: p.title, ...phraseSpan(p), ...(p.repeat ? { repeat: p.repeat } : {}) }] }
}
/** Début et fin de l'événement, comme la fiche les enregistre */
export function phraseSpan(p: Phrase): Pick<UserEvent, 'start' | 'end' | 'allDay'> {
  const iso = (day: string, t: string) => new Date(`${day}T${t}`).toISOString()
  if (!p.time) return { allDay: true, start: iso(p.day, '00:00'), end: iso(p.lastDay ?? p.day, '23:59') }
  return { start: iso(p.day, p.time), ...(p.end ? { end: iso(p.end > p.time ? p.day : dayKey(addDays(keyToDate(p.day), 1)), p.end) } : {}) }
}

/** « ven. 1 janv. à 20:00 », « du 12 janv. au 15 janv. », « aujourd’hui » */
export function phraseWhen(p: Phrase, today: string): string {
  const short = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', ...(k.slice(0, 4) === today.slice(0, 4) || daysBetween(today, k) < 180 ? {} : { year: 'numeric' }) })
  if (p.lastDay) return `du ${short(p.day)} au ${short(p.lastDay)}`
  const n = daysBetween(today, p.day), day = n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n === -1 ? 'hier' : short(p.day)
  return `${day}${p.time ? ` à ${p.time}${p.end ? ` jusqu’à ${p.end}` : ''}` : ''}${p.repeat === 'semaine' ? ', chaque semaine' : p.repeat === 'an' ? ', tous les ans' : ''}`
}
