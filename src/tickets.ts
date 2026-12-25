// ---------------------------------------------------------------------------
// Billets : place, porte, réservation et lien, sous la main le jour J. Un billet accroché à un match ou à un
// événement suit sa date (la télé décale les matchs) ; sinon il a sa propre ligne dans l'agenda. Règles testées.
// ---------------------------------------------------------------------------
import type { AgendaItem } from './agenda'
import type { Ticket, TicketKind } from './types'
import { dayKey } from './dates'

/** Icône, nom, et ce qu'on appelle « porte » et « place » pour ce type de billet */
export const TICKET_KINDS: Record<TicketKind, { icon: string; label: string; gate: string; seat: string }> = {
  match: { icon: '🏟️', label: 'Match', gate: 'Porte', seat: 'Tribune, rang, place' },
  concert: { icon: '🎤', label: 'Concert', gate: 'Porte', seat: 'Rang, place' },
  train: { icon: '🚄', label: 'Train', gate: 'Voiture', seat: 'Place' },
  avion: { icon: '✈️', label: 'Avion', gate: 'Terminal, porte', seat: 'Siège' },
  autre: { icon: '🎟️', label: 'Autre', gate: 'Entrée', seat: 'Place' },
}
/** « Porte K · Bloc 215, place 12 » */
export function ticketDetail(t: Ticket) {
  const kind = TICKET_KINDS[t.kind], word = (label: string) => label.split(',').at(-1)!.trim().replace(/^./, (c) => c.toUpperCase())
  const gate = t.gate && (t.gate.toLowerCase().startsWith(word(kind.gate).toLowerCase()) ? t.gate : `${word(kind.gate)} ${t.gate}`)
  // « 52 » ou « 12A » tout seul ne dit pas de quoi on parle
  const seat = t.seat && (/^\d+\s?[A-Z]?$/i.test(t.seat) ? `${word(kind.seat)} ${t.seat}` : t.seat)
  return [t.where, gate, seat, t.ref && `Résa ${t.ref}`].filter(Boolean).join(' · ') || undefined
}
/** Lien d'un billet : seulement une vraie adresse web */
export function ticketLink(t: Pick<Ticket, 'url'>): string | undefined {
  try { const u = new URL(t.url ?? ''); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined } catch { return undefined }
}

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
type Known = Pick<AgendaItem, 'id' | 'start' | 'allDay' | 'travel'>
/** Le billet avec la date et l'heure à jour de l'événement auquel il est accroché */
export function follow(t: Ticket, known: Known[]): Ticket {
  const e = t.eventId ? known.find((x) => x.id === t.eventId) : undefined
  if (!e) return t
  const d = new Date(e.start)
  return { ...t, day: dayKey(d), time: e.allDay ? t.time : hm(d), travel: t.travel ?? e.travel }
}

const HOUR = 3600e3
export const ticketStart = (t: Ticket) => new Date(`${t.day}T${t.time ?? '00:00'}`)
/** Fin notée (le lendemain si elle est avant le début), sinon 2 h après */
const endOf = (t: Ticket) => {
  const s = ticketStart(t)
  if (!t.time) return new Date(s.getTime() + 24 * HOUR)
  if (!t.end) return new Date(s.getTime() + 2 * HOUR)
  const e = new Date(`${t.day}T${t.end}`)
  return e > s ? e : new Date(e.getTime() + 24 * HOUR)
}

/** Agenda avec les billets : accrochés à leur événement (occupé : tu y seras), ou sur leur propre ligne */
export function withTickets(items: AgendaItem[], tickets: Ticket[]): AgendaItem[] {
  if (!tickets.length) return items
  const on = new Map(tickets.filter((t) => t.eventId).map((t) => [t.eventId!, t]))
  const seen = new Set<string>()
  const out = items.map((i) => {
    const t = on.get(i.id)
    if (!t) return i
    seen.add(t.id)
    return { ...i, travel: t.travel ?? i.travel, bits: { ...i.bits, ticket: `🎟️ ${ticketDetail(t) ?? 'Billet'}` }, ...(i.allDay ? {} : { dispo: 'busy' as const, end: i.end ?? new Date(new Date(i.start).getTime() + 2 * HOUR).toISOString() }) }
  })
  return [...out, ...tickets.filter((t) => !seen.has(t.id)).map((t): AgendaItem => ({
    id: `ticket-${t.id}`, kind: 'billet', section: 'sorties', title: `${TICKET_KINDS[t.kind].icon} ${t.name}`, start: ticketStart(t).toISOString(),
    ...(t.time ? { end: endOf(t).toISOString(), dispo: 'busy', travel: t.travel } : { allDay: true }), bits: { ticket: ticketDetail(t) ?? 'Billet' },
  }))]
}
export const ticketOf = (tickets: Ticket[], itemId: string) => tickets.find((t) => `ticket-${t.id}` === itemId)

/** À montrer sur l'accueil : ceux du jour pas encore finis, et dès 18 h ceux du lendemain matin */
export function ticketsNow(tickets: Ticket[], known: Known[], now: Date): Ticket[] {
  const limit = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, now.getHours() >= 18 ? 12 : 0)
  return tickets.map((t) => follow(t, known)).filter((t) => endOf(t) > now && ticketStart(t) < limit).sort((a, b) => ticketStart(a).getTime() - ticketStart(b).getTime())
}
/** Du plus proche au plus loin, les passés à part (les plus récents d'abord) */
export function sortTickets(tickets: Ticket[], known: Known[], now: Date) {
  const l = tickets.map((t) => follow(t, known)).sort((a, b) => ticketStart(a).getTime() - ticketStart(b).getTime())
  return { next: l.filter((t) => endOf(t) > now), past: l.filter((t) => endOf(t) <= now).reverse() }
}
