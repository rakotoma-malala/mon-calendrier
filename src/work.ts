import type { AgendaItem } from './agenda'
import { addDays, dayKey, keyToDate } from './dates'

// ---------------------------------------------------------------------------
// Travail : journée type 9h–18h, statut du jour (bureau, télétravail, congé, RTT),
// jours fériés, réunions récurrentes et compteurs de congés / RTT.
// ---------------------------------------------------------------------------

import type { DayStatus, WorkMeeting, WorkSettings } from './types'
export type { DayStatus, WorkMeeting, WorkSettings }

export const defaultWork: WorkSettings = {
  start: '09:00', end: '18:00', days: {}, meetings: [],
  cp: { base: 12.48, baseDate: '2026-11-30', perMonth: 2.08 },
  rtt: { perYear: 9, taken: 4, baseDate: '2026-12-15' },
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

/** La réunion a-t-elle lieu ce jour-là (sans tenir compte des congés) ? */
export function meetingOn(m: WorkMeeting, key: string) {
  const d = keyToDate(key)
  if (d.getDay() !== m.weekday) return false
  if (!m.nth) return true
  if (m.nth === -1) return addDays(d, 7).getMonth() !== d.getMonth()
  return Math.ceil(d.getDate() / 7) === m.nth
}

export const STATUS_LABEL: Record<DayStatus, string> = { bureau: '💼 Au travail', tt: '🏠 Télétravail', conge: '🌴 Congé', rtt: '🌴 RTT' }

/** Éléments d'agenda du travail entre deux dates (incluses) */
export function workItems(w: WorkSettings, from: string, until: string): AgendaItem[] {
  const out: AgendaItem[] = []
  for (let d = keyToDate(from); dayKey(d) <= until; d = addDays(d, 1)) {
    const k = dayKey(d)
    const h = holidayOf(k)
    if (h) { out.push({ id: `ferie-${k}`, section: 'travail', title: `🎉 Férié · ${h}`, start: `${k}T00:00`, allDay: true, detail: 'Libre', presence: true }); continue }
    const s = statusOf(w, k)
    if (!s) continue
    if (s === 'conge' || s === 'rtt') {
      out.push({ id: `work-${k}`, section: 'travail', title: STATUS_LABEL[s], start: `${k}T00:00`, allDay: true, detail: 'Libre', presence: true })
      continue
    }
    out.push({
      id: `work-${k}`, section: 'travail', title: STATUS_LABEL[s], start: `${k}T${w.start}`, end: `${k}T${w.end}`, presence: true,
      detail: s === 'tt' ? `${w.start} → ${w.end} · possiblement libre` : `${w.start} → ${w.end} · pas dispo`,
    })
    for (const m of w.meetings) {
      if (!meetingOn(m, k)) continue
      out.push({
        id: `meet-${m.id}-${k}`, section: 'travail', title: `👥 ${m.title}`, start: `${k}T${m.start}`, end: m.end ? `${k}T${m.end}` : undefined,
        detail: [m.end ? `${m.start} → ${m.end}` : m.start, s === 'tt' && 'en télétravail'].filter(Boolean).join(' · '),
      })
    }
  }
  return out
}

const round2 = (n: number) => Math.round(n * 100) / 100
const monthsBetween = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7))

/** Compteurs au jour `todayKey` : « solde » = acquis − déjà pris ; « prévu » = après les jours posés à venir */
export function leaveBalances(w: WorkSettings, todayKey: string) {
  const taken = (kind: 'conge' | 'rtt', after: string, until: string, from = '') =>
    Object.entries(w.days).filter(([k, v]) => v === kind && k > after && k >= from && k <= until && isWorkday(k)).length
  const far = '9999-12-31'
  const earned = round2(w.cp.base + w.cp.perMonth * Math.max(0, monthsBetween(w.cp.baseDate, todayKey)))
  const cpTaken = taken('conge', w.cp.baseDate, todayKey)
  const cpPlanned = taken('conge', todayKey, far)

  const year = todayKey.slice(0, 4)
  const sameYear = w.rtt.baseDate.startsWith(year)
  const rttBefore = sameYear ? w.rtt.taken : 0
  const rttAfter = sameYear ? w.rtt.baseDate : ''
  const rttTaken = rttBefore + taken('rtt', rttAfter, todayKey, `${year}-01-01`)
  const rttPlanned = taken('rtt', todayKey, `${year}-12-31`)
  return {
    cp: { solde: round2(earned - cpTaken), prevu: round2(earned - cpTaken - cpPlanned), poses: cpPlanned },
    rtt: { year, pris: rttTaken, solde: w.rtt.perYear - rttTaken, prevu: w.rtt.perYear - rttTaken - rttPlanned, poses: rttPlanned },
  }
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
  const b = endIso && dayKey(new Date(endIso)) === k ? hm(new Date(endIso)) : a
  const overlaps = allDay || (a < w.end && b >= w.start && !(a === b && (a < w.start || a >= w.end)))
  if (!overlaps) return null
  return st === 'tt' ? '🏠 Télétravail · possiblement libre' : `💼 Au travail (${w.start}–${w.end})`
}
