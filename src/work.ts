import type { AgendaItem } from './agenda'
import { addDays, dayKey, keyToDate } from './dates'
import { dict, isDay } from './valid'

// ---------------------------------------------------------------------------
// Travail : journée type 9h–18h, statut du jour (bureau, télétravail, congé, RTT),
// jours fériés, réunions récurrentes et compteurs de congés / RTT. Un congé se pose à la journée ou à la demi-journée.
// ---------------------------------------------------------------------------

import type { DayMark, DayStatus, Leave, MeetingException, WorkMeeting, WorkSettings } from './types'
export type { DayMark, DayStatus, Leave, MeetingException, WorkMeeting, WorkSettings }

export const defaultWork: WorkSettings = {
  start: '09:00', end: '18:00', days: {}, meetings: [], recount: true,
  cp: { base: 12.48, baseDate: '2026-11-30', perMonth: 2.08 },
  rtt: { perMonth: 0.75, taken: 4, baseDate: '2026-12-15' },
}

/** Réglages complets et au format actuel (valeurs par défaut, migrations des anciens formats) */
export function normalizeWork(w: unknown): WorkSettings {
  const x = (w ?? {}) as Partial<WorkSettings>
  const rtt = x.rtt && 'taken' in x.rtt && 'perMonth' in x.rtt ? x.rtt : defaultWork.rtt
  // Heure ou date vidée dans les réglages : sans valeur sûre, tout l'agenda planterait
  const hour = (v: unknown, d: string) => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : d)
  const day = (v: unknown, d: string) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : d)
  const out: WorkSettings = {
    ...defaultWork, ...x,
    start: hour(x.start, defaultWork.start), end: hour(x.end, defaultWork.end),
    cp: { ...defaultWork.cp, ...x.cp, baseDate: day(x.cp?.baseDate, defaultWork.cp.baseDate) },
    rtt: { ...rtt, baseDate: day(rtt.baseDate, defaultWork.rtt.baseDate) },
    days: dict(x.days, (d, v) => isDay(d) && isMark(v)), meetings: (x.meetings ?? []).map((m) => ({ ...m, start: hour(m.start, '10:00') })),
  }
  return x.recount || !x.cp ? { ...out, recount: true } : { ...recount(out), recount: true }
}

/**
 * Recalage demandé par l'utilisateur le 29 décembre 2026 : 4,5 RTT dans ses vacances de fin d'année, et 11,06 jours de congés
 * une fois celles-ci déduites. Une seule fois (`recount`), sur des données déjà là : ensuite, ses réglages font foi.
 */
function recount(w: WorkSettings): WorkSettings {
  const eve = '2026-12-31', size = (h: Holiday) => h.rtt + h.cp
  const trip = leavePeriods(w, '2026-12-16').filter((h) => h.from <= eve).sort((a, b) => size(b) - size(a))[0]
  const from = trip && trip.from > '2026-12-16' ? trip.from : '2026-12-16'
  const plan = trip ? planLeave(w, from, trip.to, { rtt: 4.5 }) : {}
  const out = planCount(plan).rtt === 4.5 ? withStatus(w, plan) : w
  const left = leaveBalances(out, eve).cp.solde - (trip ? taken(out.days, 'conge', eve, trip.to) : 0)
  return { ...out, cp: { ...out.cp, base: round2(out.cp.base + 11.06 - left) } }
}

/** Dimanche de Pâques (algorithme de Meeus) */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, month - 1, day)
}

const holidayCache = new Map<number, Record<string, string>>()
/** Jours fériés en France métropolitaine : AAAA-MM-JJ → nom */
export function holidays(y: number): Record<string, string> {
  const hit = holidayCache.get(y)
  if (hit) return hit
  const p = easter(y)
  const r: Record<string, string> = {
    [`${y}-01-01`]: 'Jour de l’an', [`${y}-05-01`]: 'Fête du travail', [`${y}-05-08`]: 'Victoire 1945',
    [`${y}-07-14`]: 'Fête nationale', [`${y}-08-15`]: 'Assomption', [`${y}-11-01`]: 'Toussaint',
    [`${y}-11-11`]: 'Armistice', [`${y}-12-25`]: 'Noël',
    [dayKey(addDays(p, 1))]: 'Lundi de Pâques', [dayKey(addDays(p, 39))]: 'Ascension', [dayKey(addDays(p, 50))]: 'Lundi de Pentecôte',
  }
  holidayCache.set(y, r)
  return r
}

export const holidayOf = (key: string) => holidays(+key.slice(0, 4))[key]
/** Jour ouvré : lundi–vendredi, hors férié */
export const isWorkday = (key: string) => {
  const wd = keyToDate(key).getDay()
  return wd >= 1 && wd <= 5 && !holidayOf(key)
}

// --- Une journée = un matin et un après-midi ---
const STATUSES: readonly unknown[] = ['bureau', 'tt', 'conge', 'rtt']
const isMark = (v: unknown) => typeof v === 'string' && v.split('/').length <= 2 && v.split('/').every((x) => STATUSES.includes(x))
export const isLeave = (s: DayStatus): s is Leave => s === 'conge' || s === 'rtt'
/** Matin, après-midi */
const split = (m: DayMark) => { const [am, pm = am] = m.split('/') as DayStatus[]; return [am, pm] as const }
const join = (am: DayStatus, pm: DayStatus) => (am === pm ? am : `${am}/${pm}`) as DayMark
/** Moitié posée ; `undefined` partout = toute la journée */
export type Half = 'am' | 'pm'
export const HALF_LABEL: Record<Half, string> = { am: 'le matin', pm: 'l’après-midi' }

/** Matin et après-midi d'un jour ouvré (null si week-end ou férié) */
export const halvesOf = (w: WorkSettings, key: string) => (isWorkday(key) ? split(w.days[key] ?? 'bureau') : null)
/** Part d'une note prise en congé, ou en RTT : 0, 0,5 ou 1 */
const partOf = (m: DayMark, kind: Leave) => split(m).filter((x) => x === kind).length / 2
/** Part du jour posée (congé ou RTT) : 0, 0,5 ou 1 ; 0 un week-end ou un férié */
export const leaveOn = (w: WorkSettings, key: string) => (halvesOf(w, key)?.filter(isLeave).length ?? 0) / 2
/** Où il travaille ce jour-là, même une demi-journée ; sinon congé ou RTT (null si week-end ou férié) */
export function statusOf(w: WorkSettings, key: string): DayStatus | null {
  const h = halvesOf(w, key)
  return h && (h.find((x) => !isLeave(x)) ?? h[0])
}
/** La moitié posée, quand il n'y en a qu'une */
export function halfOff(w: WorkSettings, key: string): { half: Half; kind: Leave } | undefined {
  const h = halvesOf(w, key)
  if (!h || leaveOn(w, key) !== 0.5) return undefined
  const [am, pm] = h
  return isLeave(am) ? { half: 'am', kind: am } : isLeave(pm) ? { half: 'pm', kind: pm } : undefined
}
/** Congé ou RTT toute la journée, ou une moitié (l'autre se travaille là où c'était prévu) */
export function leaveMark(w: WorkSettings, key: string, kind: Leave, half?: Half): WorkSettings['days'][string] {
  const s = statusOf(w, key), place = s === 'tt' ? 'tt' : 'bureau'
  return half === 'am' ? `${kind}/${place}` : half === 'pm' ? `${place}/${kind}` : kind
}
/** Bureau ou télétravail, sans toucher à la demi-journée posée */
export function placeMark(w: WorkSettings, key: string, place: 'bureau' | 'tt'): DayMark {
  const h = halfOff(w, key)
  return h ? (h.half === 'am' ? join(h.kind, place) : join(place, h.kind)) : place
}

const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)
/** Où la journée se coupe en deux : 13 h, ou son milieu si 13 h n'est pas dedans */
function noonOf(w: WorkSettings) {
  if (w.start < '13:00' && w.end > '13:00') return '13:00'
  const m = Math.round((minutes(w.start) + minutes(w.end)) / 2)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
/** Heures travaillées ce jour-là (null : repos, congé) */
export function workHours(w: WorkSettings, key: string): { start: string; end: string } | null {
  const h = halvesOf(w, key)
  if (!h || leaveOn(w, key) === 1) return null
  const off = halfOff(w, key)?.half
  return { start: off === 'am' ? noonOf(w) : w.start, end: off === 'pm' ? noonOf(w) : w.end }
}
/** Travaille-t-il quand commence cette réunion ? Hors des heures habituelles, elle suit la moitié où elle tombe */
export function worksAt(w: WorkSettings, key: string, time: string) {
  const h = halvesOf(w, key)
  return !!h && !isLeave(h[time < noonOf(w) ? 0 : 1])
}

/** Change le statut de jours ouvrés ; « bureau » = rien d'enregistré. Seule écriture de `days`. */
export function withStatus(w: WorkSettings, changes: Record<string, DayMark>): WorkSettings {
  const days = { ...w.days }
  for (const [k, s] of Object.entries(changes)) {
    if (s === 'bureau') delete days[k]
    else days[k] = s
  }
  return { ...w, days }
}

/** La réunion a-t-elle lieu ce jour-là (sans tenir compte des congés) ? */
export function meetingOn(m: WorkMeeting, key: string) {
  const d = keyToDate(key)
  if (d.getDay() !== m.weekday) return false
  if (!m.nth) return true
  if (m.nth === -1) return addDays(d, 7).getMonth() !== d.getMonth()
  return Math.ceil(d.getDate() / 7) === m.nth
}

/** Occurrence d'une réunion ce jour-là, exception appliquée (null si pas de réunion ou annulée) */
export function occurrence(m: WorkMeeting, key: string) {
  if (!meetingOn(m, key)) return null
  const x = m.exceptions?.[key]
  if (x?.cancelled) return null
  return { title: x?.title ?? m.title, start: x?.start ?? m.start, end: x ? ('end' in x ? x.end : m.end) : m.end, changed: !!x }
}

export const meetingItemId = (meetingId: string, key: string) => `meet-${meetingId}-${key}`
/** « meet-<id>-AAAA-MM-JJ » → { id, date } */
export function parseMeetingItemId(itemId: string) {
  if (!itemId.startsWith('meet-')) return null
  return { id: itemId.slice(5, -11), date: itemId.slice(-10) }
}

export const STATUS_LABEL: Record<DayStatus, string> = { bureau: '💼 Au travail', tt: '🏠 Télétravail', conge: '🌴 Congé', rtt: '🌴 RTT' }
/** Ce qui est posé ce jour-là : « 🌴 RTT », « 🌴 RTT l’après-midi », « 🌴 RTT et congé » (undefined : rien) */
export function leaveLabelOf(w: WorkSettings, key: string): string | undefined {
  const h = halvesOf(w, key), off = halfOff(w, key)
  if (off) return `${STATUS_LABEL[off.kind]} ${HALF_LABEL[off.half]}`
  return h && leaveOn(w, key) === 1 ? (h[0] === h[1] ? STATUS_LABEL[h[0]] : '🌴 RTT et congé') : undefined
}

/** Éléments d'agenda du travail entre deux dates (incluses) */
export function workItems(w: WorkSettings, from: string, until: string): AgendaItem[] {
  const out: AgendaItem[] = []
  for (let d = keyToDate(from); dayKey(d) <= until; d = addDays(d, 1)) {
    const k = dayKey(d)
    const h = holidayOf(k)
    if (h) { out.push({ id: `ferie-${k}`, section: 'travail', title: `🎉 Férié · ${h}`, start: `${k}T00:00`, allDay: true, bits: { info: 'Libre' }, kind: 'presence' }); continue }
    const s = statusOf(w, k)
    if (!s) continue
    const hours = workHours(w, k), off = leaveLabelOf(w, k)
    if (off) out.push({ id: `${hours ? 'demi' : 'work'}-${k}`, section: 'travail', title: off, start: `${k}T00:00`, allDay: true, ...(hours ? { half: true } : {}), bits: { info: 'Libre' }, kind: 'presence' })
    if (!hours) continue
    out.push({
      id: `work-${k}`, section: 'travail', title: STATUS_LABEL[s], start: `${k}T${hours.start}`, end: `${k}T${hours.end}`, kind: 'presence',
      dispo: s === 'tt' ? 'maybe' : 'busy',
      bits: { when: `${hours.start} → ${hours.end}`, info: s === 'tt' ? 'possiblement libre' : undefined },
    })
    for (const m of w.meetings) {
      const o = occurrence(m, k)
      if (!o || !worksAt(w, k, o.start)) continue
      out.push({
        id: meetingItemId(m.id, k), kind: 'reunion', section: 'travail', dispo: 'busy', title: `👥 ${o.title}`, start: `${k}T${o.start}`, end: o.end ? `${k}T${o.end}` : undefined,
        bits: { when: o.end ? `${o.start} → ${o.end}` : o.start, info: [o.changed && 'modifiée cette fois', s === 'tt' && 'en télétravail'].filter(Boolean).join(' · ') },
      })
    }
  }
  return out
}

const round2 = (n: number) => Math.round(n * 100) / 100
/** Un nombre de jours, écrit : « 4,5 » */
export const daysText = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

// --- Compteur RTT : seule définition de « acquis » et « utilisés » (janvier → décembre, perdus au 1er janvier) ---
/** RTT acquis dans l'année du jour `key` : perMonth au début de chaque mois */
export const rttEarned = (w: WorkSettings, key: string) => round2(w.rtt.perMonth * +key.slice(5, 7))
/** Jours pris en `kind` après `after`, jusqu'à `until` inclus (une demi-journée = 0,5) */
const taken = (days: WorkSettings['days'], kind: Leave, after: string, until: string) =>
  Object.entries(days).reduce((n, [k, v]) => n + (k > after && k <= until && isWorkday(k) ? partOf(v, kind) : 0), 0)
/** RTT utilisés dans l'année `year` jusqu'à `until` inclus : `taken` au baseDate + jours RTT ouvrés marqués après */
export function rttUsed(w: WorkSettings, days: WorkSettings['days'], year: string, until: string) {
  const base = w.rtt.baseDate.startsWith(year) ? w.rtt : { taken: 0, baseDate: `${year}-00-00` }
  return base.taken + taken(days, 'rtt', base.baseDate, until < `${year}-12-31` ? until : `${year}-12-31`)
}
const monthsBetween = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7))

/** Compteurs au jour `todayKey` : « solde » = acquis − déjà pris ; « prévu » = après les jours posés à venir */
export function leaveBalances(w: WorkSettings, todayKey: string) {
  const one = (kind: 'conge', c: { base: number; baseDate: string; perMonth: number }) => {
    const earned = round2(c.base + c.perMonth * Math.max(0, monthsBetween(c.baseDate, todayKey)))
    const pris = taken(w.days, kind, c.baseDate, todayKey)
    const poses = taken(w.days, kind, todayKey, '9999-12-31')
    return { solde: round2(earned - pris), prevu: round2(earned - pris - poses), poses }
  }
  const year = todayKey.slice(0, 4)
  const earned = rttEarned(w, todayKey)
  const pris = rttUsed(w, w.days, year, todayKey)
  const poses = rttUsed(w, w.days, year, `${year}-12-31`) - pris
  return {
    cp: one('conge', w.cp),
    rtt: { year, solde: round2(earned - pris), prevu: round2(earned - pris - poses), poses, max: round2(w.rtt.perMonth * 12) },
  }
}

/** Dispo d'une journée : « 🏠 Télétravail 09:00–18:00 · possiblement libre », « 😎 Week-end · libre »… */
export function dayAvailability(w: WorkSettings, key: string): string {
  const h = holidayOf(key)
  if (h) return `🎉 Férié (${h}) · libre`
  const st = statusOf(w, key)
  if (!st) return '😎 Week-end · libre'
  const hours = workHours(w, key), off = leaveLabelOf(w, key)
  return [hours && `${STATUS_LABEL[st]} ${hours.start}–${hours.end}${st === 'tt' ? ' · possiblement libre' : ''}`, off && `${off} · libre`].filter(Boolean).join(', ')
}

/** Dispo pour un moment perso : « au travail », « télétravail : possiblement libre », « congé : libre »… (null si rien à signaler) */
export function availability(w: WorkSettings, startIso: string, endIso?: string, allDay?: boolean): string | null {
  const s = new Date(startIso)
  const k = dayKey(s)
  const st = statusOf(w, k)
  if (!st) return holidayOf(k) ? `🎉 Férié (${holidayOf(k)}) · libre` : null
  const hours = workHours(w, k), off = leaveLabelOf(w, k)
  if (!hours) return `${off} · libre`
  const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const a = hm(s)
  const b = !endIso ? a : dayKey(new Date(endIso)) === k ? hm(new Date(endIso)) : '23:59'
  const during = (h: { start: string; end: string }) => allDay || (a < h.end && b >= h.start && !(a === b && (a < h.start || a >= h.end)))
  if (!during(hours)) return off && during(w) ? `${off} · libre` : null
  return st === 'tt' ? '🏠 Télétravail · possiblement libre' : `💼 Au travail (${hours.start}–${hours.end})`
}

/** Ce qu'il veut poser : une moitié de journée (un seul jour), et combien de RTT, au demi près (absent : l'app propose) */
export interface LeaveWish { half?: Half; rtt?: number }
export type LeavePlan = WorkSettings['days']
/**
 * Poser des jours (AAAA-MM-JJ, dans l'ordre), week-ends et fériés ignorés. RTT d'abord, puis congés : autant de RTT que
 * demandé, sinon tant qu'il en reste assez (acquis au mois du jour, moins tous ceux posés dans l'année).
 */
export function planDays(w: WorkSettings, keys: string[], { half, rtt }: LeaveWish = {}): LeavePlan {
  const open = keys.filter(isWorkday), days = { ...w.days }, plan: LeavePlan = {}, size = half ? 0.5 : 1
  for (const k of open) if (leaveOn(w, k)) delete days[k] // on repart de zéro sur la plage
  let left = rtt
  for (const k of open) {
    const y = k.slice(0, 4)
    const n = left === undefined ? (rttEarned(w, k) - rttUsed(w, days, y, `${y}-12-31`) >= size ? size : 0) : Math.min(size, left)
    if (left !== undefined) left -= n
    plan[k] = half || n !== 0.5 ? leaveMark(w, k, n ? 'rtt' : 'conge', half) : 'rtt/conge'
    days[k] = plan[k]
  }
  return plan
}
/** RTT et congés d'un plan, en jours */
export function planCount(plan: LeavePlan) {
  const sum = (kind: Leave) => Object.values(plan).reduce((n, m) => n + partOf(m, kind), 0)
  return { rtt: sum('rtt'), cp: sum('conge') }
}
const plural = (n: number) => (n >= 2 ? 's' : '')
/** « 4,5 RTT + 3,5 congés » */
export const costLabel = ({ rtt, cp }: { rtt: number; cp: number }) => [rtt && `${daysText(rtt)} RTT`, cp && `${daysText(cp)} congé${plural(cp)}`].filter(Boolean).join(' + ')
/** « 3 jours ouvrés : 1 RTT + 2 congés », « Une demi-journée de RTT » ('' : rien à poser) */
export function planLabel(plan: LeavePlan): string {
  const c = planCount(plan), n = c.rtt + c.cp
  return n === 0.5 ? `Une demi-journée de ${c.rtt ? 'RTT' : 'congé'}` : n ? `${daysText(n)} jour${plural(n)} ouvré${plural(n)} : ${costLabel(c)}` : ''
}
const between = (from: string, to: string) => { const keys: string[] = []; for (let d = keyToDate(from); dayKey(d) <= to; d = addDays(d, 1)) keys.push(dayKey(d)); return keys }
/** Poser tous les jours ouvrés d'une plage */
export const planLeave = (w: WorkSettings, from: string, to: string, wish?: LeaveWish) => planDays(w, between(from, to), wish)
/** Ce qui est déjà posé sur toute une plage, pour la modifier sans rien perdre (undefined : il y reste du travail) */
export function wishOf(w: WorkSettings, from: string, to: string): LeaveWish | undefined {
  const open = between(from, to).filter(isWorkday), half = open.length === 1 ? halfOff(w, open[0])?.half : undefined
  if (!open.length || !(half || open.every((k) => leaveOn(w, k) === 1))) return undefined
  return { half, rtt: planCount(Object.fromEntries(open.map((k) => [k, w.days[k]]))).rtt }
}
export interface Holiday { from: string; to: string; rtt: number; cp: number; half?: Half }
/** Ce qui est posé et pas fini avant `since`, regroupé : deux jours séparés seulement par du repos font les mêmes vacances */
export function leavePeriods(w: WorkSettings, since: string): Holiday[] {
  const out: Holiday[] = []
  for (const k of Object.keys(w.days).filter((k) => leaveOn(w, k)).sort()) {
    const last = out.at(-1), c = planCount({ [k]: w.days[k] }), half = halfOff(w, k)?.half
    if (last && !half && !last.half && !between(last.to, k).slice(1, -1).some(isWorkday)) { last.to = k; last.rtt += c.rtt; last.cp += c.cp }
    else out.push({ from: k, to: k, ...c, ...(half ? { half } : {}) })
  }
  return out.filter((h) => h.to >= since)
}
