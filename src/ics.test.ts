import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { calEntry, icsOf, pack, unpack, type CalEntry } from './ics'
import { expandRepeats, repeatDays } from './repeat'
import type { SportEvent, Ticket, UserEvent } from './types'

const now = new Date('2026-12-25T12:00:00Z')
const iso = (local: string) => new Date(local).toISOString()
const lines = (e: CalEntry, a: Parameters<typeof icsOf>[1] = '1h') => icsOf(e, a, now).split('\r\n')
const get = (e: CalEntry, name: string, a?: Parameters<typeof icsOf>[1]) => lines(e, a).find((l) => l.startsWith(name))
const ev = (p: Partial<UserEvent>): UserEvent => ({ id: 'e', section: 'sorties', title: 'Resto', start: iso('2027-01-29T20:00'), ...p })
const entry = (e: UserEvent, series = false, id = e.id) => calEntry(id, buildAgenda({ events: expandRepeats([e], '2026-12-01', '2028-12-31') }).items, { events: [e], tickets: [] }, series)!

describe('fichier calendrier', () => {
  it('événement avec heure, note et alerte', () => {
    const l = lines(entry(ev({ end: iso('2027-01-29T22:30'), note: 'Table pour 4; dire « Léa, 20 h »\nParking' })))
    expect(l).toContain(`DTSTART:${iso('2027-01-29T20:00').replace(/[-:]|\.000/g, '')}`)
    expect(l).toContain('DESCRIPTION:Table pour 4\\; dire « Léa\\, 20 h »\\nParking')
    expect(l.slice(l.indexOf('BEGIN:VALARM'))).toEqual(['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Resto', 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''])
    expect(lines(entry(ev({})), 'non')).not.toContain('BEGIN:VALARM')
  })
  it('sans fin : 1 h', () => { expect(get(entry(ev({})), 'DTEND')).toBe(`DTEND:${iso('2027-01-29T21:00').replace(/[-:]|\.000/g, '')}`) })
  it('journée entière : du premier jour au lendemain du dernier', () => {
    const e = entry(ev({ allDay: true, start: iso('2027-01-29T00:00'), end: iso('2027-01-31T23:59') }))
    expect([get(e, 'DTSTART'), get(e, 'DTEND'), get(e, 'TRIGGER', 'veille')]).toEqual(['DTSTART;VALUE=DATE:20270129', 'DTEND;VALUE=DATE:20270201', 'TRIGGER:-PT6H'])
  })
  it('lignes de 75 octets au plus, sans abîmer les emojis', () => {
    const title = '🎂 Anniversaire de Léa-Marguerite à la maison 🎉🎉🎉 avec tout le monde, même Éloïse et Zoé 🥳'
    const raw = icsOf(entry(ev({ title })), '1h', now)
    expect(Math.max(...raw.split('\r\n').map((x) => new TextEncoder().encode(x).length))).toBeLessThanOrEqual(75)
    expect(raw.replaceAll('\r\n ', '')).toContain(`SUMMARY:${title.replaceAll(',', '\\,')}`)
  })
})

describe('série', () => {
  it('la fois touchée, ou toute la série avec ses fois supprimées', () => {
    const e = ev({ repeat: 'semaine', repeatUntil: '2027-06-30', skip: ['2027-02-05'] })
    expect(get(entry(e, false, 'rep-e-2027-02-12'), 'RRULE')).toBeUndefined()
    const all = entry(e, true, 'rep-e-2027-02-12')
    expect([get(all, 'DTSTART'), get(all, 'RRULE'), get(all, 'EXDATE')]).toEqual(['DTSTART:20270129T200000', 'RRULE:FREQ=WEEKLY;UNTIL=20270630T235959', 'EXDATE:20270205T200000'])
  })
  it('le 31 et le 29 février tombent le dernier jour des mois courts, comme dans Paddock', () => {
    const m = ev({ repeat: 'mois', start: iso('2027-01-31T10:00') }), y = ev({ repeat: 'an', allDay: true, start: iso('2028-02-29T00:00') })
    expect(repeatDays(m, '2027-01-01', '2027-03-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
    expect(get({ ...m, series: m }, 'RRULE')).toBe('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
    expect(get({ ...y, series: y }, 'RRULE')).toBe('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1')
    expect(get({ ...m, start: iso('2027-01-12T10:00'), series: { repeat: 'quinzaine' } }, 'RRULE')).toBe('RRULE:FREQ=WEEKLY;INTERVAL=2')
  })
})

describe('match et billet', () => {
  const match: SportEvent = { id: 'm', section: 'foot', title: 'PSG – Lens', start: iso('2027-02-07T21:00'), competition: 'Ligue 1', tag: 'PSG' }
  const t: Ticket = { id: 't', kind: 'match', name: 'PSG – Lens', day: '2027-02-07', gate: 'K', seat: 'Bloc 215', where: 'Parc des Princes', note: 'Écharpe', eventId: 'm' }
  const from = (id: string, tickets: Ticket[], sports = [match]) => calEntry(id, buildAgenda({ sports, tickets }).items, { events: [], tickets })
  it('match : 2 h', () => { expect(from('m', [])).toMatchObject({ title: '⚽ PSG – Lens', end: iso('2027-02-07T23:00'), detail: 'PSG · Ligue 1' }) })
  it('billet accroché : le match, avec la place et le lieu', () => {
    const e = { id: 'm', title: '⚽ PSG – Lens', where: 'Parc des Princes', detail: '🎟️ Porte K · Bloc 215\nÉcharpe\nPSG · Ligue 1' }
    expect([from('ticket-t', [t]), from('m', [t])]).toMatchObject([e, e])
  })
  it('billet seul, ou dont le match a disparu : sa propre date', () => {
    expect(from('ticket-t', [{ ...t, time: '20:00' }], [])).toMatchObject({ id: 'ticket-t', start: iso('2027-02-07T20:00'), detail: '🎟️ Porte K · Bloc 215\nÉcharpe' })
    expect(from('ticket-zz', [t])).toBeUndefined()
  })
})

it('passage vers Safari : aller-retour exact, lien coupé refusé', () => {
  const h = { title: 'Dîner 🍝 chez « Zoé »', when: 'vendredi', ics: icsOf(entry(ev({})), '1h', now) }
  expect(pack(h)).toMatch(/^[\w-]+$/)
  expect(unpack(pack(h))).toEqual(h)
  expect([unpack(pack(h).slice(0, -9)), unpack('ouvert'), unpack(pack({ ...h, ics: '<script>' }))]).toEqual([undefined, undefined, undefined])
})
