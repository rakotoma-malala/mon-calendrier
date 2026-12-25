import type { AgendaItem } from './agenda'
import { addDays, dayKey, keyToDate } from './dates'

// ---------------------------------------------------------------------------
// Travail : journée type 9h–18h, statut du jour (bureau, télétravail, congé, RTT),
// jours fériés, réunions récurrentes et compteurs de congés / RTT.
// ---------------------------------------------------------------------------

import type { DayStatus, MeetingException, WorkMeeting, WorkSettings } from './types'
export type { DayStatus, MeetingException, WorkMeeting, WorkSettings }

export const defaultWork: WorkSettings = {
  start: '09:00', end: '18:00', days: {}, meetings: [],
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
  return {
    ...defaultWork, ...x,
    start: hour(x.start, defaultWork.start), end: hour(x.end, defaultWork.end),
    cp: { ...defaultWork.cp, ...x.cp, baseDate: day(x.cp?.baseDate, defaultWork.cp.baseDate) },
    rtt: { ...rtt, baseDate: day(rtt.baseDate, defaultWork.rtt.baseDate) },
    days: x.days ?? {}, meetings: (x.meetings ?? []).map((m) => ({ ...m, start: hour(m.start, '10:00') })),
  }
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

/** Statut d'un jour ouvré (null si week-end ou férié) */
export function statusOf(w: WorkSettings, key: string): DayStatus | null {
  if (!isWorkday(key)) return null
  return w.days[key] ?? 'bureau'
}

/** Change le statut de jours ouvrés ; « bureau » = rien d'enregistré. Seule écriture de `days`. */
export function withStatus(w: WorkSettings, changes: Record<string, DayStatus>): WorkSettings {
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

/** Éléments d'agenda du travail entre deux dates (incluses) */
export function workItems(w: WorkSettings, from: string, until: string): AgendaItem[] {
  const out: AgendaItem[] = []
  for (let d = keyToDate(from); dayKey(d) <= until; d = addDays(d, 1)) {
    const k = dayKey(d)
    const h = holidayOf(k)
    if (h) { out.push({ id: `ferie-${k}`, section: 'travail', title: `🎉 Férié · ${h}`, start: `${k}T00:00`, allDay: true, bits: { info: 'Libre' }, kind: 'presence' }); continue }
    const s = statusOf(w, k)
    if (!s) continue
    if (s === 'conge' || s === 'rtt') {
      out.push({ id: `work-${k}`, section: 'travail', title: STATUS_LABEL[s], start: `${k}T00:00`, allDay: true, bits: { info: 'Libre' }, kind: 'presence' })
      continue
    }
    out.push({
      id: `work-${k}`, section: 'travail', title: STATUS_LABEL[s], start: `${k}T${w.start}`, end: `${k}T${w.end}`, kind: 'presence',
      dispo: s === 'tt' ? 'maybe' : 'busy',
      bits: { when: `${w.start} → ${w.end}`, info: s === 'tt' ? 'possiblement libre' : undefined },
    })
    for (const m of w.meetings) {
      const o = occurrence(m, k)
      if (!o) continue
      out.push({
        id: meetingItemId(m.id, k), kind: 'reunion', section: 'travail', dispo: 'busy', title: `👥 ${o.title}`, start: `${k}T${o.start}`, end: o.end ? `${k}T${o.end}` : undefined,
        bits: { when: o.end ? `${o.start} → ${o.end}` : o.start, info: [o.changed && 'modifiée cette fois', s === 'tt' && 'en télétravail'].filter(Boolean).join(' · ') },
      })
    }
  }
  return out
}

const round2 = (n: number) => Math.round(n * 100) / 100

// --- Compteur RTT : seule définition de « acquis » et « utilisés » (janvier → décembre, perdus au 1er janvier) ---
/** RTT acquis dans l'année du jour `key` : perMonth au début de chaque mois */
export const rttEarned = (w: WorkSettings, key: string) => round2(w.rtt.perMonth * +key.slice(5, 7))
/** RTT utilisés dans l'année `year` jusqu'à `until` inclus : `taken` au baseDate + jours RTT ouvrés marqués après */
export function rttUsed(w: WorkSettings, days: WorkSettings['days'], year: string, until: string) {
  const base = w.rtt.baseDate.startsWith(year) ? w.rtt : { taken: 0, baseDate: '' }
  return base.taken + Object.entries(days).filter(([k, v]) => v === 'rtt' && k.startsWith(year) && k > base.baseDate && k <= until && isWorkday(k)).length
}
const monthsBetween = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7))

/** Compteurs au jour `todayKey` : « solde » = acquis − déjà pris ; « prévu » = après les jours posés à venir */
export function leaveBalances(w: WorkSettings, todayKey: string) {
  const count = (kind: 'conge' | 'rtt', after: string, until: string) =>
    Object.entries(w.days).filter(([k, v]) => v === kind && k > after && k <= until && isWorkday(k)).length
  const one = (kind: 'conge', c: { base: number; baseDate: string; perMonth: number }) => {
    const earned = round2(c.base + c.perMonth * Math.max(0, monthsBetween(c.baseDate, todayKey)))
    const pris = count(kind, c.baseDate, todayKey)
    const poses = count(kind, todayKey, '9999-12-31')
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
  if (st === 'conge' || st === 'rtt') return `${STATUS_LABEL[st]} · libre`
  return `${STATUS_LABEL[st]} ${w.start}–${w.end}${st === 'tt' ? ' · possiblement libre' : ''}`
}

/** Dispo pour un moment perso : « au travail », « télétravail : possiblement libre », « congé : libre »… (null si rien à signaler) */
export function availability(w: WorkSettings, startIso: string, endIso?: string, allDay?: boolean): string | null {
  const s = new Date(startIso)
  const k = dayKey(s)
  const st = statusOf(w, k)
  if (!st) return holidayOf(k) ? `🎉 Férié (${holidayOf(k)}) · libre` : null
  if (st === 'conge' || st === 'rtt') return `🌴 ${st === 'rtt' ? 'RTT' : 'Congé'} · libre`
  const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const a = hm(s)
  const b = !endIso ? a : dayKey(new Date(endIso)) === k ? hm(new Date(endIso)) : '23:59'
  const overlaps = allDay || (a < w.end && b >= w.start && !(a === b && (a < w.start || a >= w.end)))
  if (!overlaps) return null
  return st === 'tt' ? '🏠 Télétravail · possiblement libre' : `💼 Au travail (${w.start}–${w.end})`
}

/**
 * Poser des jours (AAAA-MM-JJ, dans l'ordre) : RTT tant qu'il en reste au moins 1 (acquis au mois du jour,
 * moins tous ceux posés dans l'année), le reste en congés. Week-ends et fériés ignorés.
 */
export function planDays(w: WorkSettings, keys: string[]): Record<string, 'conge' | 'rtt'> {
  const days = { ...w.days }
  const plan: Record<string, 'conge' | 'rtt'> = {}
  for (const k of keys) {
    if (!isWorkday(k)) continue
    if (days[k] === 'conge' || days[k] === 'rtt') delete days[k] // on repart de zéro sur la plage
    const y = k.slice(0, 4)
    const available = rttEarned(w, k) - rttUsed(w, days, y, `${y}-12-31`)
    plan[k] = available >= 1 ? 'rtt' : 'conge'
    days[k] = plan[k]
  }
  return plan
}
/** « 3 jours ouvrés : 1 RTT + 2 congés » ('' : rien à poser) */
export function planLabel(plan: Record<string, 'conge' | 'rtt'>): string {
  const n = Object.values(plan), rtt = n.filter((x) => x === 'rtt').length, cp = n.length - rtt
  return n.length ? `${n.length} jour${n.length > 1 ? 's' : ''} ouvré${n.length > 1 ? 's' : ''} : ${[rtt && `${rtt} RTT`, cp && `${cp} congé${cp > 1 ? 's' : ''}`].filter(Boolean).join(' + ')}` : ''
}
/** Poser tous les jours ouvrés d'une plage */
export function planLeave(w: WorkSettings, from: string, to: string) {
  const keys: string[] = []
  for (let d = keyToDate(from); dayKey(d) <= to; d = addDays(d, 1)) keys.push(dayKey(d))
  return planDays(w, keys)
}
