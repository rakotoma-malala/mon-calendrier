import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { emptyData, normalizeData } from './data'
import { dayKey } from './dates'
import { expandRepeats, findEvent, occurrenceOf, repeatDays, repeatLabel, repeatOps } from './repeat'
import { busySlots } from './share'
import type { UserEvent } from './types'

const iso = (s: string) => new Date(s).toISOString()
const ev = (p: Partial<UserEvent> = {}): UserEvent => ({ id: 'a-b-c', section: 'sorties', title: 'Sport', start: iso('2026-12-22T19:00'), end: iso('2026-12-22T20:30'), repeat: 'semaine', ...p })

describe('événements qui se répètent', () => {
  it('chaque semaine, une sur deux, jusqu’à une date, fois supprimées', () => {
    expect(repeatDays(ev(), '2026-12-01', '2027-01-06')).toEqual(['2026-12-22', '2026-12-29', '2027-01-05'])
    expect(repeatDays(ev({ repeat: 'quinzaine' }), '2026-12-23', '2027-01-20')).toEqual(['2027-01-05', '2027-01-19'])
    expect(repeatDays(ev({ repeatUntil: '2026-12-29', skip: ['2026-12-22'] }), '2026-12-01', '2027-02-01')).toEqual(['2026-12-29'])
  })
  it('chaque mois le 31 : dernier jour des mois courts ; chaque année le 29 février', () => {
    expect(repeatDays(ev({ repeat: 'mois', start: iso('2026-12-31T10:00') }), '2027-01-01', '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
    expect(repeatDays(ev({ repeat: 'an', start: iso('2024-02-29T00:00') }), '2027-01-01', '2028-12-31')).toEqual(['2027-02-28', '2028-02-29'])
  })
  it('série commencée il y a longtemps : aucune fois oubliée au bord de la période', () => {
    const e = ev({ start: iso('1998-05-03T00:00'), repeat: 'an' })
    expect(repeatDays(e, '2026-05-03', '2027-05-03')).toEqual(['2026-05-03', '2027-05-03'])
    expect(repeatDays(ev({ start: iso('2015-01-06T19:00') }), '2026-12-22', '2026-12-29')).toEqual(['2026-12-22', '2026-12-29'])
  })
  it('même heure après le changement d’heure, id retrouvé', () => {
    const o = occurrenceOf(ev(), '2027-04-06')
    expect([new Date(o.start).getHours(), new Date(o.end!).getHours(), dayKey(new Date(o.start))]).toEqual([19, 20, '2027-04-06'])
    expect(findEvent([ev()], o.id)).toMatchObject({ day: '2027-04-06', event: { id: 'a-b-c' } })
    expect(findEvent([ev()], 'autre')).toBeUndefined()
  })
  it('modifier une fois la sort de la série ; modifier tout déplace toutes les fois', () => {
    const shown = { ...occurrenceOf(ev(), '2026-12-29'), id: 'a-b-c' }
    const once = repeatOps.detach([ev()], 'a-b-c', '2026-12-29', { ...shown, id: 'n', title: 'Piscine' })
    expect(expandRepeats(once, '2026-12-22', '2027-01-05').map((e) => [e.title, dayKey(new Date(e.start))])).toEqual([['Sport', '2026-12-22'], ['Sport', '2027-01-05'], ['Piscine', '2026-12-29']])
    // Le mercredi 30 à 18 h au lieu du mardi 29 à 19 h
    const all = repeatOps.editAll([ev({ skip: ['2027-01-05'] })], 'a-b-c', '2026-12-29', { ...shown, start: iso('2026-12-30T18:00'), end: iso('2026-12-30T19:00') })
    expect(all[0]).toMatchObject({ start: iso('2026-12-23T18:00'), end: iso('2026-12-23T19:00'), skip: ['2027-01-06'] })
    // Ne se répète plus : il reste la fois affichée
    expect(repeatOps.editAll([ev()], 'a-b-c', '2026-12-29', { ...shown, repeat: undefined })[0]).toMatchObject({ start: shown.start, repeat: undefined })
  })
  it('agenda et lien partagé : le sport occupe, l’anniversaire non', () => {
    const events = [ev(), ev({ id: 'x', title: 'Anniversaire Léa', repeat: 'an', allDay: true, start: iso('1998-12-24T00:00'), end: iso('1998-12-24T23:59') })]
    const agenda = buildAgenda({ events: expandRepeats(events, '2026-12-01', '2027-01-31') })
    expect(agenda.day('2026-12-24').allDay[0]).toMatchObject({ title: 'Anniversaire Léa', dispo: undefined, detail: 'Toute la journée · 🔁 tous les ans' })
    expect(agenda.day('2026-12-29').events[0].detail).toContain('tous les mardis')
    expect(busySlots(agenda.items, new Date('2026-12-23T10:00'), 14).map((s) => dayKey(new Date(s.s)))).toEqual(['2026-12-29', '2027-01-05'])
    expect(repeatLabel(ev({ repeat: 'quinzaine' }))).toBe('un mardi sur deux')
  })
  it('données abîmées : fréquence inconnue ou date invalide ignorées', () => {
    const d = normalizeData({ ...emptyData(), events: [{ ...ev(), repeat: 'toto', repeatUntil: '', skip: ['', '2026-12-29'] }], limits: { a: 10, b: -1, c: 'x' }, reaction: 'x' }, '2026-12-24')
    expect(d.events[0]).toMatchObject({ repeat: undefined, repeatUntil: undefined, skip: ['2026-12-29'] })
    expect([d.limits, d.reaction]).toEqual([{ a: 10 }, undefined])
  })
})
