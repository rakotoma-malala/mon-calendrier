// ---------------------------------------------------------------------------
// Fichier calendrier (.ics) d'un élément de l'agenda, avec son alerte : c'est l'iPhone qui prévient, Paddock reste
// sans notifications. Règles pures, testées (RFC 5545). Rien ne passe par un serveur.
// ---------------------------------------------------------------------------
import { detailOf, type AgendaItem } from './agenda'
import type { AppData, UserEvent } from './types'
import { addDays, dayKey, keyToDate } from './dates'
import { findEvent } from './repeat'
import { titled } from './sections'
import { ticketDetail, ticketOf } from './tickets'

export interface CalEntry {
  id: string
  title: string
  start: string // ISO
  end?: string // ISO
  allDay?: boolean
  detail?: string
  where?: string
  /** Temps de trajet, en minutes : propose une alerte à l'heure de partir */
  travel?: number
  /** Présent = toute la série */
  series?: Pick<UserEvent, 'repeat' | 'repeatUntil' | 'skip'>
}

/** Choix d'alerte → déclencheur de l'iPhone. Journée entière : compté depuis minuit */
export const ALERTS = { heure: [['1h', '1 h avant', '-PT1H'], ['3h', '3 h avant', '-PT3H'], ['15m', '15 min avant', '-PT15M'], ['debut', 'À l’heure', 'PT0S'], ['veille', 'La veille', '-P1D'], ['non', 'Aucune', '']],
  jour: [['veille', 'La veille à 18 h', '-PT6H'], ['matin', 'Le jour même à 9 h', 'PT9H'], ['semaine', '1 semaine avant', '-P7D'], ['non', 'Aucune', '']] } as const
export type AlertId = (typeof ALERTS)['heure' | 'jour'][number][0] | 'depart' | 'avantDepart'
/** Les choix d'un élément, le meilleur d'abord : avec un trajet, être prévenu au moment de partir */
export function alertsFor(e: Pick<CalEntry, 'allDay' | 'travel'>): readonly (readonly [AlertId, label: string, trigger: string])[] {
  if (e.allDay || !e.travel) return ALERTS[e.allDay ? 'jour' : 'heure']
  return [['depart', 'À l’heure de partir', `-PT${e.travel}M`], ['avantDepart', '15 min avant de partir', `-PT${e.travel + 15}M`], ...ALERTS.heure]
}

const HOUR = 3600e3
const pad = (n: number) => String(n).padStart(2, '0')
const utc = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, '')
const dayOnly = (key: string) => key.replaceAll('-', '')
/** Heure « telle qu'à la montre » : une série garde son heure malgré le changement d'heure */
const floating = (d: Date) => `${dayOnly(dayKey(d))}T${pad(d.getHours())}${pad(d.getMinutes())}00`
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[;,]/g, (c) => `\\${c}`)

/** 75 octets au plus par ligne, sans couper un caractère en deux */
function fold(line: string) {
  const out: string[] = []
  let cur = '', size = 0
  for (const c of line) {
    const n = new TextEncoder().encode(c).length
    if (size + n > 74) { out.push(cur); cur = ''; size = 0 }
    cur += c
    size += n
  }
  return [...out, cur].join('\r\n ')
}

function rule({ repeat, repeatUntil }: NonNullable<CalEntry['series']>, start: Date, allDay?: boolean) {
  const d = start.getDate()
  // Le 31 (ou le 29 février) tombe le dernier jour des mois plus courts, comme dans Paddock
  const last = `BYMONTHDAY=${Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`
  const freq = repeat === 'semaine' ? 'WEEKLY' : repeat === 'quinzaine' ? 'WEEKLY;INTERVAL=2'
    : repeat === 'mois' ? (d > 28 ? `MONTHLY;${last}` : 'MONTHLY') : start.getMonth() === 1 && d === 29 ? 'YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'YEARLY'
  return `RRULE:FREQ=${freq}${repeatUntil ? `;UNTIL=${dayOnly(repeatUntil)}${allDay ? '' : 'T235959'}` : ''}`
}

export function icsOf(e: CalEntry, alert: AlertId, now = new Date()): string {
  const start = new Date(e.start), end = e.end ? new Date(e.end) : undefined, s = e.series
  const trigger = alertsFor(e).find(([id]) => id === alert)?.[2]
  const at = (name: string, d: Date) => (s ? `${name}:${floating(d)}` : `${name}:${utc(d)}`)
  // La fin d'une journée entière est le lendemain (exclu)
  const when = e.allDay
    ? [`DTSTART;VALUE=DATE:${dayOnly(dayKey(start))}`, `DTEND;VALUE=DATE:${dayOnly(dayKey(addDays(keyToDate(dayKey(end && end > start ? new Date(end.getTime() - 1) : start)), 1)))}`]
    : [at('DTSTART', start), at('DTEND', end && end > start ? end : new Date(start.getTime() + HOUR))]
  const skipped = (s?.skip ?? []).map((k) => (e.allDay ? `EXDATE;VALUE=DATE:${dayOnly(k)}` : `EXDATE:${dayOnly(k)}T${floating(start).slice(9)}`))
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Paddock//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:paddock-${e.id}`, `DTSTAMP:${utc(now)}`, ...when, ...(s?.repeat ? [rule(s, start, e.allDay), ...skipped] : []),
    `SUMMARY:${text(e.title)}`, ...(e.where ? [`LOCATION:${text(e.where)}`] : []), ...(e.detail ? [`DESCRIPTION:${text(e.detail)}`] : []),
    ...(trigger ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(e.title)}`, `TRIGGER:${trigger}`, 'END:VALARM'] : []),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n')
}

/** Élément de l'agenda → ce qu'on envoie ; un billet accroché à un match part avec le match */
export function calEntry(id: string, items: AgendaItem[], data: Pick<AppData, 'events' | 'tickets'>, series = false): CalEntry | undefined {
  const own = ticketOf(data.tickets, id), target = own?.eventId && items.some((i) => i.id === own.eventId) ? own.eventId : id
  const hit = findEvent(data.events, target), ticket = own ?? data.tickets.find((t) => t.eventId === target)
  const e = hit?.event, item = items.find((i) => i.id === target)
  const sport = item?.kind === 'match'
  const seat = ticket && ticketDetail({ ...ticket, where: undefined })
  const more = { where: ticket?.where, detail: [seat && `🎟️ ${seat}`, ticket?.note, e ? e.note : sport ? detailOf(item.bits, ['ticket']) : undefined].filter(Boolean).join('\n') || undefined }
  if (e?.repeat && series) return { id: e.id, title: e.title, start: e.start, end: e.end, allDay: e.allDay, travel: e.travel, series: { repeat: e.repeat, repeatUntil: e.repeatUntil, skip: e.skip }, ...more }
  if (!item) return undefined
  return {
    id: item.id, title: sport ? titled(item) : item.title, start: item.start, allDay: item.allDay, travel: item.travel,
    end: item.end ?? (sport && !item.allDay ? new Date(new Date(item.start).getTime() + (item.of ? 1 : 2) * HOUR).toISOString() : undefined), ...more,
  }
}

// --- Passage de l'app à Safari : tout tient dans l'adresse, après le # (jamais envoyé au site) ---
export interface Handoff { title: string; when: string; ics: string }
export const pack = (h: Handoff) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([h.title, h.when, h.ics])))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export function unpack(s: string): Handoff | undefined {
  try {
    const l: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))))
    if (Array.isArray(l) && l.length === 3 && l.every((x) => typeof x === 'string') && l[2].startsWith('BEGIN:VCALENDAR')) return { title: l[0], when: l[1], ics: l[2] }
  } catch { /* lien coupé */ }
  return undefined
}
export const icsHref = (ics: string) => `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`
