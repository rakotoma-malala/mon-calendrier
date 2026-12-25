import { describe, expect, it } from 'vitest'
import { dayRows, firstHour, hourAt, hourLabel, marks } from './dayLayout'

const d = (hm: string) => new Date(`2026-12-16T${hm}`)
const brief = (l: ReturnType<typeof dayRows<{ id?: string; start: Date; end?: Date }>>) => l.map((r) => [r.item?.id ?? (r.over ? `${r.over.id}…` : 'libre'), r.from, r.to])

describe('la Journée en lignes', () => {
  it('un rendez-vous occupe toute sa durée, et le temps libre est dit entre deux', () => {
    expect(brief(dayRows([{ id: 'b', start: d('18:00') }, { id: 'a', start: d('10:00'), end: d('12:30') }]))).toEqual([['libre', 7, 10], ['a', 10, 12.5], ['libre', 12.5, 18], ['b', 18, 19], ['libre', 19, 24]])
  })
  it('la journée de travail couvre 9 h – 18 h : une réunion la coupe, puis elle reprend', () => {
    const rows = brief(dayRows([{ id: 'travail', start: d('09:00'), end: d('18:00') }, { id: 'réunion', start: d('10:00'), end: d('11:00') }]))
    expect(rows).toEqual([['libre', 7, 9], ['travail', 9, 10], ['réunion', 10, 11], ['travail…', 11, 18], ['libre', 18, 24]])
  })
  it('deux choses qui se chevauchent sont toutes les deux là, l’une après l’autre', () => {
    const rows = brief(dayRows([{ id: 'match', start: d('21:00') }, { id: 'concert', start: d('20:30'), end: d('23:45') }]))
    expect(rows.slice(1)).toEqual([['concert', 20.5, 21], ['match', 21, 22], ['concert…', 22, 23.75]])
  })
  it('un GP à 5 h est en haut ; une fin à minuit va jusqu’en bas', () => {
    expect(brief(dayRows([{ id: 'gp', start: d('05:30') }, { id: 'nuit', start: d('20:00'), end: new Date('2026-12-17T00:00') }]))).toEqual([['libre', 5, 5.5], ['gp', 5.5, 6.5], ['libre', 6.5, 20], ['nuit', 20, 24]])
  })
  it('nuit vide repliée : 7 h, ou plus tôt s’il s’y passe quelque chose', () => {
    expect([firstHour([]), firstHour([{ start: d('09:00') }]), firstHour([{ start: d('05:30') }]), firstHour([], d('02:10'))]).toEqual([7, 7, 5, 2])
  })
  it('toucher le temps libre donne l’heure touchée, à la demi-heure, sans déborder', () => {
    const r = { from: 12.25, to: 18 }
    expect([hourAt(r, 0), hourAt(r, .5), hourAt(r, 1), hourAt({ from: 22, to: 24 }, 1)]).toEqual(['12:30', '15:00', '18:00', '23:30'])
    expect([marks({ from: 10, to: 12 }), marks({ from: 7, to: 14 }), hourLabel(9.5), hourLabel(24)]).toEqual([[], [10, 12], '09:30', 'minuit'])
  })
})
