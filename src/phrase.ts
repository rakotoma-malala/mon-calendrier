// ---------------------------------------------------------------------------
// « Une phrase et c'est noté » : comprendre « dîner avec Léa vendredi 20h », « kebab 12 € » ou « lait, œufs ».
// Tout se passe sur le téléphone. L'app montre ce qu'elle a compris et n'enregistre rien sans validation ; le type
// se change d'un appui (`force`), et la date suit : « vendredi » est à venir pour un dîner, passé pour une dépense.
// Argent et congés : jamais deviné à moitié. Deux prix, une moitié de journée pas dite ou un férié = `missing`, pas une valeur au hasard.
// ---------------------------------------------------------------------------
import { guessCategory, INCOME_SOURCES } from './budget/logic'
import { budgetOps } from './budget/budget'
import { addDays, dayInMonth, dayKey, daysBetween, keyToDate } from './dates'
import { HALF_LABEL, isWorkday, placeMark, planDays, withStatus, type Half } from './work'
import { shoppingOps } from './shopping'
import { newTask } from './tasks'
import { tripOn } from './trips'
import type { AppData, Repeat, UserEvent } from './types'

export type PhraseKind = 'perso' | 'tache' | 'depense' | 'courses' | 'dette' | 'conge' | 'tt'
/** Exemples du champ, un par jour : chacun doit être compris (testé) */
export const EXAMPLES = ['dîner vendredi 20h', 'kebab 12 €', 'lait, œufs, pain', 'coiffeur le 12 à 14h30', 'Sam me doit 20 €', 'ciné samedi soir', 'télétravail demain', 'appeler Léa demain', 'congé lundi']
export interface Phrase {
  kind: PhraseKind
  /** Ce qui reste une fois la date, l'heure et le prix enlevés ('' : il manque de quoi il s'agit) ; pour quoi, si c'est une dette */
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
  /** Dette : avec qui ('' : pas dit), et dans quel sens (`mine` : c'est moi qui dois) */
  who?: string
  mine?: boolean
  /** Congé ou télétravail : tous les jours dits, dans l'ordre (vide : pas dit) */
  days?: string[]
  /** Congé : la moitié de journée dite ; `true` = « demi-journée », sans dire laquelle */
  half?: Half | true
  /** Une deuxième heure ou un deuxième prix est resté dans le texte : la phrase dit deux choses */
  second?: boolean
}

// Même longueur que le texte tapé : une position trouvée ici est valable là-bas
const plain = (s: string) => s.replace(/[\u00c0-\u017f]/g, (c) => c.normalize('NFD')[0]).replace(/[\u00a0\u202f]/g, ' ').replaceAll('’', "'").toLowerCase()

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS = ['janv(?:ier)?', 'fev(?:r|rier)?', 'mars', 'avr(?:il)?', 'mai', 'juin', 'juil(?:let)?', 'aout', 'sept(?:embre)?', 'oct(?:obre)?', 'nov(?:embre)?', 'dec(?:embre)?']
const MONTH = `(${MONTHS.join('|')})\\b\\.?`
const month = (s: string) => MONTHS.findIndex((m) => new RegExp(`^${m}$`).test(s))
/** Un nombre qui n'est pas une heure ni un prix */
const ALONE = '(?!\\d)(?! ?(?:h\\b|h\\d|heures?\\b|:\\d|€|euros?\\b|balles\\b|min\\b))'
const HOUR = '(\\d{1,2}) ?(?:h(?:eures?)?(?![a-z])|:)(?: ?(\\d{2}))?(?!\\d)'
/** Des centimes, pas « 1,50 L de lait » */
const NOT_UNIT = '(?![\\d.,])(?! ?(?:kg|g|mg|cl|ml|l|km|cm|m|%)\\b)'

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (h?: string, m?: string) => (h !== undefined && +h < 24 && +(m ?? 0) < 60 ? `${pad(+h)}:${pad(+(m ?? 0))}` : undefined)
const later = (time: string, minutes: number) => { const m = (+time.slice(0, 2) * 60 + +time.slice(3) + minutes) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }

const OUT = /^(aller|manger|bruncher|boire|voir|sortir|jouer|courir|feter|danser|partir|visiter|rejoindre|retrouver)\b/
const NOUNS = /^(diner|dejeuner|gouter|souper|papier|cahier|panier|burger|cheeseburger|dossier|atelier|loyer|courrier|poster|poker|premier|dernier|hiver|hier|super|concert)\b/
/** Quelque chose à faire : un verbe à l'infinitif, ou un mot du boulot */
const TODO = /^([a-z]{2,}er|faire|refaire|rendre|prendre|mettre|remettre|ecrire|lire|relire|finir|remplir|repondre|vendre|revoir|tenir|suivre|traduire|construire)\b/
const WORK = /\b(reu|reunion|mails?|client|dossier|rapport|presentation|slides?|devis|facture)\b/
/** Moments de la journée et repas : l'heure proposée quand aucune n'est écrite */
const MOMENTS: [RegExp, string][] = [[/petit[- ]?dej/, '09:00'], [/\bbrunch/, '11:30'], [/\b(dej|dejeuner)\b/, '12:30'], [/\bgouter\b/, '16:30'], [/\bapero/, '19:00'], [/\b(diner|souper|soiree)\b/, '20:00']]

/** « je dois appeler… », « faut que… » : le début se retire, il reste ce qu'il y a à faire */
const MUST = /^(?:je dois |(?:il )?faut (?:que je |que j'|qu'on )?|(?:ne )?pas oublier (?:de |d')|n'oublie pas (?:de |d')|pense[rz]? a )(?=[a-z])/
/** De l'argent qui rentre (« payé 12 € » et « j'ai remboursé Sam » sortent) */
const INCOME = /^(?:mon |le )?salaire\b|^(?:la |ma )?paie\b(?! (?:le|la|les|un|une|du|des) | l')|^(?:la |ma )paye\b|^(?:ma |la |une )?prime\b|\bm'(?:a|ont) rembourse\b|^remboursement\b(?! (?:du |de |d')?(?:pret|credit|emprunt)\b)|^(?:j'ai )?(?:vendu|recu)\b/
const HOME = '(?:chez moi|(?:a |de |depuis )?la maison)'
/** Rien d'autre que « congé » ou « télétravail » : « demander un congé à Paul » reste une tâche */
const LEAVE = /^(?:(?:je |j'ai |on )?(?:pose[rz]?|pris|prends?|prendre|suis|serai|mets?) )?(?:(?:en|un|une|des|mes|ma|mon|le|la|de|\d+) )*(?:jours? )?(?:(?:de |d'|en ))?(?:conges?(?: payes?)?|rtt|cp|off)$|^(?:je )?poser? (?:un |une |ma |mon )?(?:jour|journee)$|^(?:je )?poser?$/
const REMOTE = new RegExp(`^(?:(?:je |j'|on )?(?:suis|serai|fais|ferai|bosser?|travailler?|mets?) )?(?:(?:en|du|de|le) )*(?:teletravail|tt|home ?office|remote|distanciel)$|^(?:(?:je |on )?(?:bosser?|travailler?|suis|serai) )?(?:de |depuis )?${HOME}$`)
const OFFISH = /\b(?:conges?|rtt|cp|off|poser?|teletravail|tt|home ?office|remote|distanciel|chez moi|la maison)\b/
const money = (k: PhraseKind) => k === 'depense' || k === 'dette'
const wholeDays = (k: PhraseKind) => k === 'conge' || k === 'tt'

/** « Sam me doit … pour le resto », « je dois … à Sam », « prêté … à Sam » (date et prix déjà retirés) */
function readDebt(s: string): Pick<Phrase, 'who' | 'mine'> & { what: string } | undefined {
  const name = (x = '') => { const w = x.replace(/ (?:il|elle|ils|elles)$/i, '').trim(); return /^(?:on|il|elle|ils|elles)$/i.test(w) ? '' : w.charAt(0).toUpperCase() + w.slice(1) }
  const why = (x = '') => { const w = x.replace(/^(?:pour|de|sur|d['’])\s*/i, '').trim(); return w.charAt(0).toUpperCase() + w.slice(1) }
  // « dette Sam 20 € » ne dit pas dans quel sens : on le demande
  if (/^dettes?\b/i.test(s)) return { who: '', mine: false, what: '' }
  const me = /^(.*?) ?\bme (?:doit|doivent|devait|devaient)\b ?(?:encore ?)?(.*)$/i.exec(s)
  if (me) return { who: name(me[1]), mine: false, what: why(me[2]) }
  const verb = /^(?:je |j['’])?(?:(dois)(?: encore)?(?: (?:payer|rendre|rembourser|donner))?|(?:ai )?(?:(emprunt[ée]r?)|pr[êe]t[ée]r?|avanc[ée]r?))(?: (.*))?$/i.exec(s)
  if (!verb) return undefined
  const rest = /^(?:(?:pour )?(.+?) )?(?:à|a|au|aux) (.+?)(?: (?:pour|sur) (.+))?$/i.exec(verb[3] ?? '')
  if (rest) return { who: name(rest[2]), mine: !!(verb[1] ?? verb[2]), what: why(rest[1] ?? rest[3]) }
  // « je dois 20 € » : il manque à qui ; « avancer le dossier » n'est pas une dette
  return verb[1] && !verb[3] ? { who: '', mine: true, what: '' } : undefined
}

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
  // « 12,50 boulangerie » : deux chiffres après la virgule, c'est un prix
  const cents = !price && take(new RegExp(`(?:^| )(\\d{1,4}),(\\d{2})${NOT_UNIT}`))
  if (cents) amount = Number(`${cents[1]}.${cents[2]}`)
  // « uber 14.30 hier » est un prix, « réunion 14.30 demain » une heure
  const dot = amount === undefined && new RegExp(`(?:^| )(\\d{1,4})\\.(\\d{2})${NOT_UNIT}`).exec(hay)
  if (dot) {
    const asTime = +dot[1] >= 6 && +dot[1] < 24 && +dot[2] < 60 && !/\bhier\b/.test(hay)
      && (force ? !money(force) : new RegExp(`\\b(?:demain|ce|soir|matin|aprem|midi|prochain|week|le|${DAYS.join('|')}|a|vers)\\b`).test(hay) || !guessCategory(hay.replace(dot[0], ' ').trim(), 'depense', []))
    if (asTime) hay = hay.slice(0, dot.index) + dot[0].replace('.', ':') + hay.slice(dot.index + dot[0].length)
    else { take(new RegExp(`(?:^| )${dot[1]}\\.${dot[2]}(?!\\d)`)); amount = Number(`${dot[1]}.${dot[2]}`) }
  }

  // --- Type, quand il est écrit ---
  const shop = take(/^(?:il faut |faut |je dois |penser a )?(?:r?acheter\b|courses?(?: ?:|(?= .*[a-z].*,)))(?: (?:du|de la|des|les?|la)\b| de l')? ?/)
  const todo = !shop && take(/^(?:tache|todo|a faire) ?:? ?/)

  // --- Heure ---
  let time: string | undefined, end: string | undefined
  // « 14h et 16h » sans « entre », ce sont deux choses
  const range = take(new RegExp(`(?:\\bde )?\\b${HOUR}(?: a | ?- ?| jusqu'a )${HOUR}`)) ?? take(new RegExp(`\\bentre ${HOUR} et ${HOUR}`)) ?? take(new RegExp(`\\b(?:de|entre) (\\d{1,2})()(?: a | et )${HOUR}`))
  if (range) { time = hm(range[1], range[2]); end = hm(range[3], range[4]) }
  let written = !!range
  // « de 2h » est une durée, « à partir de 19h » non
  const lasts = take(new RegExp(`\\b(?:pendant${hay.includes('a partir de') ? '' : '|de'}) (?:(\\d) ?h(?:eures?)? ?(\\d{2})?|(\\d{1,3}) ?min(?:utes?)?)\\b`))
  if (!time) {
    const m = take(new RegExp(`(?:\\b(?:a partir de|a|vers|des|pour) )?\\b${HOUR}(?: du (matin|soir))?`))
    written = !!m
    if (m) time = hm(m[3] === 'soir' && +m[1] < 12 ? String(+m[1] + 12) : m[1], m[2])
    // « dîner à 8h » : personne ne dîne le matin
    if (m && !m[3] && time && time < '12:00' && /\b(diner|apero|soiree)\b/.test(hay)) time = later(time, 720)
  }
  const noon = !time && !/\bapres[- ]?midi\b/.test(hay) && take(/(?:\b(?:a|vers|ce) )?\bmidi\b( et demie?)?/)
  if (noon) time = noon[1] ? '12:30' : '12:00'
  const midnight = !time && take(/(?:\b(?:a|vers) )?\bminuit\b/)
  if (midnight) time = '00:00'
  const part = take(/(?:\b(ce|cet|cette|dans|en|le|l'|du|au) ?(?:l')?)?\b(matin|matinee|aprem|apres[- ]?midi|soir)\b/)
  if (part && !time) time = part[2].startsWith('mat') ? '09:00' : part[2] === 'soir' ? '20:00' : '14:00'
  if (!time) time = MOMENTS.find(([re]) => re.test(hay))?.[1]
  if (lasts && time) end ??= later(time, lasts[3] ? +lasts[3] : +lasts[1] * 60 + +(lasts[2] ?? 0))

  // --- Jour ---
  // « coiffeur 25 € samedi 15h » : une dépense n'a pas d'heure, c'est un rendez-vous à venir (« ciné 12 € hier 20h » non)
  const ahead = !force && amount !== undefined && written && !!time && !/\b(?:hier|dernier)\b/.test(hay)
    && (time > clock || new RegExp(`\\b(?:demain|${DAYS.join('|')}|${MONTHS.join('|')}|\\d{1,2}/\\d{1,2})\\b`).test(hay))
  /** « vendredi » : le prochain, sauf pour une dépense, déjà faite */
  const past = force ? money(force) : amount !== undefined && !ahead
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
    [new RegExp(`\\bdu (\\d{1,2})(?:er)? au (\\d{1,2})(?:er)?${ALONE}`), (m) => {
      const from = near(+m[1]), to = from && Array.from({ length: 31 }, (_, i) => dayKey(addDays(keyToDate(from), i))).find((k) => +k.slice(8) === +m[2])
      return from && to ? { day: from, lastDay: to } : undefined
    }],
    [new RegExp(`\\b(?:du|de) (${DAYS.join('|')}) (?:au|a|jusqu'a) (${DAYS.join('|')})\\b`), (m) => {
      const [a, b] = [m[1], m[2]].map((d) => DAYS.indexOf(d)), gap = (a - now.getDay() + 7) % 7, from = past ? (gap ? gap - 7 : 0) : gap || 7
      return { day: plus(from), lastDay: plus(from + ((b - a + 7) % 7)) }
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
    [new RegExp(`\\ble (\\d{1,2})(?:er)?${ALONE}(?= ?(?:$|,|¦|a\\b|et\\b|pour\\b|avec\\b))`), (m) => on(near(+m[1]))],
  ]
  /** La première date reconnue, retirée du texte */
  const nextDate = (): Day => {
    for (const [re, make] of DATES) {
      const before = [hay, left] as const, m = take(re), at = m ? make(m) : undefined
      if (at) return at
      ;[hay, left] = before // « 31/02 » n'existe pas : le texte reste
    }
    return undefined
  }
  let when = nextDate()
  const found = when

  // --- Ce qui reste ---
  const tidy = (s: string) => {
    let t = s.replace(/¦+/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,;.])/g, '$1').trim()
    for (let old = ''; old !== t;) { old = t; t = t.replace(/^(?:[àa]|et|vers|pour|[,;:.\-–])(?:\s|$)/i, '').replace(/(?:^|\s)(?:[àa]|au|le|la|pour|de|du|des|d['’]|vers|et|ce|cet|chaque|avant|d['’]ici|[:\-–])$/i, '').replace(/[,;:.]$/, '').trim() }
    return t.charAt(0).toUpperCase() + t.slice(1)
  }
  // « congé lundi et mardi » : tous les jours dits, pas seulement le premier
  const days = new Set<string>()
  let off: PhraseKind | undefined, halved: RegExpExecArray | false | null = false
  if (force ? wholeDays(force) : OFFISH.test(hay)) {
    const before = [hay, left] as const
    halved = take(/\b(?:une? |ma |mon |la |le )?demi(?:[- ]?journee)?(?: (?:de |d')?|$)/)
    if (!when && take(/\b(?:toute )?(?:la )?semaine prochaine\b/)) { const n = 8 - (now.getDay() || 7); when = { day: plus(n), lastDay: plus(n + 4) } }
    for (let d = when; d; d = nextDate()) for (let k = d.day; k <= (d.lastDay ?? d.day); k = dayKey(addDays(keyToDate(k), 1))) days.add(k)
    const text = plain(tidy(left))
    off = REMOTE.test(text) ? 'tt' : LEAVE.test(text) && (found || !/poser?$/.test(text)) ? 'conge' : undefined
    if (!off && !force) { [hay, left] = before; when = found }
  }
  // « prime 500 », « Sam me doit 20 » : le prix sans le dire, quand le reste ne laisse pas de doute
  const NUMBER = /(?:^| )(\d{1,3}(?: \d{3})+|\d{1,5})(?:[.,](\d{1,2}))?(?=$|[ ¦])/
  const lone = amount === undefined && (force ? force === 'dette' : INCOME.test(plain(tidy(left))) || readDebt(tidy(left).replace(NUMBER, ''))) && take(NUMBER)
  if (lone) amount = Number(`${lone[1].replace(/ /g, '')}.${lone[2] ?? 0}`)
  const debt = (force ? force === 'dette' : amount !== undefined) ? readDebt(tidy(left)) : undefined
  const must = !shop && !todo && !debt && take(MUST)
  const free = plain(tidy(left))
  const parts = tidy(left).split(/\s*[,;]\s*|\s+et\s+/i).map((x) => x.replace(/^(?:du|des|de la|de l['’])\s?/i, '')).filter(Boolean)
  const list = parts.length > 1 && parts.every((p) => p.split(' ').length <= 3)
  const verb = TODO.test(free) && !NOUNS.test(free)
  const guess = (): PhraseKind => {
    if (off) return off
    if (debt) return 'dette'
    if (amount !== undefined && !ahead) return 'depense'
    if (shop) return 'courses'
    if (todo) return 'tache'
    // « kebab 12 », « resto 30 samedi » : un prix sans le dire, si ça ne parle pas de demain
    const bare = !time && /^(.+?) (\d{1,4}([.,]\d{1,2})?)$/.exec(free), cat = bare && guessCategory(bare[1], 'depense', [])
    const spent = !!cat && (!!bare[3] || cat !== '🛒 Courses') && (!found || readPhrase(text, now, { usuals, force: 'depense' })!.day <= today)
    if (found && spent) return 'depense'
    if (OUT.test(free) || /^(rdv|rendez-vous)\b/.test(free)) return 'perso'
    if (found || time) return must || verb || WORK.test(free) ? 'tache' : 'perso'
    if (must || verb || WORK.test(free)) return 'tache'
    // « amende 135 » : on n'achète pas 135 amendes
    if (spent || /\d \d{3}$/.test(free) || (bare && +bare[2].replace(',', '.') >= 20)) return 'depense'
    if (list || usuals.some((u) => plain(u) === free) || free.split(' ').length <= 2) return 'courses'
    return 'perso'
  }
  const kind = force ?? guess()
  // Un prix trouvé après coup (« kebab 12 samedi ») : relu comme une dépense, donc samedi dernier
  if (!force && money(kind) && !past && found) return readPhrase(text, now, { usuals, force: kind })
  let title = tidy(left)
  // « midi avec Léa » : l'heure est partie avec le mot, il reste « avec Léa »
  if (kind === 'perso' && /^avec\s/i.test(title)) title = noon ? `Déjeuner a${title.slice(1)}` : part?.[2] === 'soir' ? `Soirée a${title.slice(1)}` : title
  if (kind === 'depense') {
    title = tidy(tidy(left).replace(/^(?:(?:j['’]ai )?(?:pay[ée]r?|d[ée]pens[ée]r?|achet[ée])\s(?:le |la |les |l['’]|un |une |du |des )?|j['’]ai (?=rembours)|de |d['’])/i, ''))
    const bare = amount === undefined && /^(.+?) (\d{1,5}(?:[.,]\d{1,2})?)$/.exec(title)
    // « voiture 12 500 » : 500 ou 12 500 ? On ne choisit pas
    if (bare && !(/\d$/.test(bare[1]) && /^\d{3}/.test(bare[2]))) { title = bare[1]; amount = Number(bare[2].replace(',', '.')) }
  }
  if (kind === 'dette') title = debt?.what ?? ''
  if (ahead && amount && (kind === 'perso' || kind === 'tache') && title) title += ` (${String(amount).replace('.', ',')} €)`
  const second = money(kind) ? new RegExp(`\\d ?(?:€|euros?\\b|balles\\b)|\\d[.,]\\d{2}\\b`).test(plain(tidy(left))) : (kind === 'perso' || kind === 'tache') && !!time && new RegExp(`\\b${HOUR}`).test(plain(title))
  const born = kind === 'perso' && /\banniv/.test(free)
  // Une heure seule : aujourd'hui, ou demain si elle est déjà passée
  if (!when) when = { day: time && !range && !midnight && kind !== 'depense' && time <= clock ? plus(1) : today }
  // Samedi minuit : la nuit de samedi à dimanche
  if (midnight) when = { day: dayKey(addDays(keyToDate(when.day), 1)) }
  const spread = kind === 'perso' && when.lastDay && when.lastDay > when.day && !time
  // « RTT demain matin » : une moitié de journée ; avec une vraie heure, on demande
  const leaving = kind === 'conge' && !written && !noon && !midnight && !lasts
  const half = kind === 'tt' && halved ? true : !leaving ? undefined : part?.[2].startsWith('mat') ? 'am' : part && part[2] !== 'soir' ? 'pm' : halved && !part ? true : undefined
  if (half) time = undefined
  return {
    kind, title, day: when.day, items: kind === 'courses' ? parts : [],
    ...(spread ? { lastDay: when.lastDay } : {}),
    ...((kind === 'perso' || kind === 'tache' || wholeDays(kind)) && time ? { time, ...(end && end !== time ? { end } : {}) } : {}),
    ...(kind === 'perso' && (when.repeat || (born && found)) ? { repeat: when.repeat ?? 'an' } : {}),
    ...(money(kind) && amount ? { amount } : {}),
    ...(kind === 'depense' && INCOME.test(free) ? { income: true } : {}),
    ...(kind === 'dette' ? { who: debt?.who ?? '', mine: !!debt?.mine } : {}),
    ...(wholeDays(kind) ? { days: days.size || kind === 'conge' ? [...days].sort() : [today], ...(when.repeat ? { repeat: when.repeat } : {}) } : {}),
    ...(half ? { half } : {}),
    ...(second ? { second: true } : {}),
  }
}

/** Prêt à enregistrer ? Sinon, ce qu'il manque */
export function missing(p: Phrase): string | undefined {
  if (p.kind === 'courses') return p.items.length ? undefined : 'Dis ce qu’il faut acheter.'
  if (wholeDays(p.kind)) {
    if (p.repeat) return 'Un jour à la fois, par exemple « télétravail mardi ».'
    if (!p.days?.length) return 'Dis quel jour, par exemple « congé lundi ».'
    if (!p.days.some(isWorkday)) return p.kind === 'conge' ? 'Week-end ou férié : tu es déjà libre, rien à poser.' : 'Week-end ou férié : pas de travail ce jour-là.'
    if (p.time || (p.kind === 'tt' && p.half)) return p.kind === 'conge' ? 'Un congé se pose à la journée, le matin ou l’après-midi. Enlève l’heure, ou choisis « Événement ».' : 'Le télétravail se note en jours entiers. Enlève l’heure, ou choisis « Événement ».'
    if (p.half === true) return 'Dis quelle moitié, par exemple « RTT demain matin ».'
    return p.half && p.days.length > 1 ? 'Une demi-journée à la fois, par exemple « RTT demain matin ».' : undefined
  }
  if (money(p.kind) && p.second) return 'Un seul prix à la fois : note l’autre juste après.'
  if (p.kind === 'dette' && !p.who) return 'Dis avec qui, par exemple « Sam me doit 20 € » ou « je dois 20 € à Sam ».'
  if (p.kind !== 'dette' && !p.title) return 'Dis de quoi il s’agit.'
  return money(p.kind) && !p.amount ? 'Il manque le prix, par exemple « 12 € ».' : undefined
}

/** Moitié dite, une fois la phrase complète (`missing` a demandé laquelle) */
export const phraseHalf = (p: Phrase): { half?: Half } => (p.half && p.half !== true ? { half: p.half } : {})

export const phraseCategory = (p: Phrase, d: Pick<AppData, 'transactions'>) => guessCategory(p.title, p.income ? 'revenu' : 'depense', d.transactions) ?? (p.income ? INCOME_SOURCES[0] : '📦 Autre')

/** Enregistre ce qui a été compris. `ids` : un par fiche créée, choisis avant (`update` peut rejouer la fonction) */
export function addPhrase(d: AppData, p: Phrase, today: string, ids: string[]): AppData {
  let i = 0
  const id = () => ids[i++]
  if (p.kind === 'courses') return { ...d, ...shoppingOps.add({ shopping: d.shopping, usuals: d.usuals }, p.items.join(', '), id) }
  if (p.kind === 'dette') return { ...d, debts: [...d.debts, { id: id(), who: p.who!, amount: p.amount!, mine: !!p.mine, date: p.day, ...(p.title ? { what: p.title } : {}) }] }
  // Comme le formulaire : RTT d'abord, le reste en congés
  if (p.kind === 'conge') return { ...d, work: withStatus(d.work, planDays(d.work, p.days!, phraseHalf(p))) }
  if (p.kind === 'tt') return { ...d, work: withStatus(d.work, Object.fromEntries(p.days!.filter(isWorkday).map((k) => [k, placeMark(d.work, k, 'tt')]))) }
  if (p.kind === 'tache') {
    // Une phrase dit ce qu'il y a à faire : même datée d'aujourd'hui, la tâche n'est pas déjà cochée
    const t = newTask({ date: p.day, text: p.title, start: p.time, end: p.end && p.time && p.end > p.time ? p.end : undefined }, today, { id: id() })
    return { ...d, tasks: [...d.tasks, t] }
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
  if (p.days) {
    const on = p.days.filter(isWorkday), all = p.days.length
    const { half } = phraseHalf(p)
    if (half) return `${on[0] === today ? 'aujourd’hui' : daysBetween(today, on[0]) === 1 ? 'demain' : short(on[0])}, ${HALF_LABEL[half]}`
    // Une plage sans trou se dit « du … au … »
    return on.length > 2 && daysBetween(p.days[0], p.days[all - 1]) === all - 1 ? `du ${short(on[0])} au ${short(on.at(-1)!)}` : on.map((k) => (k === today ? 'aujourd’hui' : daysBetween(today, k) === 1 ? 'demain' : short(k))).join(', ')
  }
  if (p.lastDay) return `du ${short(p.day)} au ${short(p.lastDay)}`
  const n = daysBetween(today, p.day), day = n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n === -1 ? 'hier' : short(p.day)
  return `${day}${p.time ? ` à ${p.time}${p.end ? ` jusqu’à ${p.end}` : ''}` : ''}${p.repeat === 'semaine' ? ', chaque semaine' : p.repeat === 'an' ? ', tous les ans' : ''}`
}
