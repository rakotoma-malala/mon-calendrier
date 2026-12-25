// Sans spoil, trajet, moments libres, voyage, mot du jour, F1 en direct
import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { emptyData, normalizeData } from './data'
import { diaryTime, diaryDay, setWord, someWords } from './diary'
import { parseRace } from './espn'
import { freeLabel, freeMessage, freeTimes } from './free'
import { alertsFor, icsOf } from './ics'
import { settle } from './predictions'
import type { Slot } from './share'
import { gives, isSecret, spoilOps, veil } from './spoil'
import { liveEvents } from './special'
import { leaveLabel, leavingSoon, nextMove, travelLabel } from './travel'
import { tripMoney, tripOn, tripPlans, tripWhen } from './trips'
import type { Prediction, SportEvent, Ticket, Transaction, Trip, UserEvent } from './types'

const iso = (s: string) => new Date(s).toISOString()
const now = new Date('2026-12-24T14:20')

describe('mode sans spoil', () => {
  const e = (id: string, start: string, x: Partial<SportEvent> = {}): SportEvent => ({ id, section: 'foot', title: 'PSG – OM', competition: 'Ligue 1', start: iso(start), ...x })
  const sports = [e('hier', '2026-12-23T21:00', { result: '2–1' }), e('vieux', '2026-12-10T21:00', { result: '0–0' }), e('futur', '2026-12-26T21:00'), e('lol', '2026-12-22T18:00', { section: 'esport', result: '3–1', maps: [['A', 13, 5]] }), e('gp', '2026-12-20T14:00', { section: 'moto', tag: 'F1', result: 'P1 Norris', podium: ['a', 'b', 'c'] }), e('film', '2026-12-23T00:00', { section: 'medias', result: 'x' })]
  it('coupé : rien ne change', () => expect(veil(sports, undefined, now)).toBe(sports))
  it('cache score, podium et maps des 7 derniers jours, pas les vieux', () => {
    const v = veil(sports, { seen: [] }, now)
    expect(v.filter((x) => x.veiled).map((x) => x.id)).toEqual(['hier', 'lol', 'gp'])
    expect(v.some((x) => x.veiled && (x.result || x.podium || x.maps))).toBe(false)
    expect(v.find((x) => x.id === 'vieux')!.result).toBe('0–0')
  })
  it('révélé, un résultat revient, et lui seul', () => expect(veil(sports, { seen: ['hier'] }, now).filter((x) => x.veiled).map((x) => x.id)).toEqual(['lol', 'gp']))
  it('dans l’agenda, la ligne dit qu’un résultat est caché, sans le donner', () => {
    const l = buildAgenda({ sports: veil(sports, { seen: [] }, now) }).items
    expect(l.find((i) => i.id === 'hier')).toMatchObject({ veiled: true, detail: 'Ligue 1 · 🙈 Résultat caché' })
    expect(JSON.stringify(l)).not.toMatch(/2–1|Norris|3–1/)
  })
  it('un match en cours est secret lui aussi, avant même son résultat', () => {
    const live = e('live', '2026-12-24T13:30')
    expect(isSecret({ seen: [] }, live, now)).toBe(true)
    expect(isSecret(undefined, live, now)).toBe(false)
    expect(gives([live], { seen: [] }, 'foot', now)).toBe(true)
    expect(gives([live], { seen: ['live'] }, 'foot', now)).toBe(false)
  })
  it('un résultat caché n’est pas pris pour un match en cours', () => {
    const late = e('late', '2026-12-24T10:00', { result: '4–0' })
    expect(liveEvents(veil([late], { seen: [] }, now), now)).toEqual([])
  })
  it('les pronos ne trahissent rien : résultat oublié en activant, remis une fois révélé', () => {
    const p: Prediction = { id: 'hier', kind: 'psg', title: 'PSG – OM', start: iso('2026-12-23T21:00'), score: [2, 1], result: { score: [2, 1] } }
    const d = spoilOps.on({ ...emptyData(), predictions: [p] }, now)
    expect(d.predictions[0].result).toBeUndefined()
    expect(settle(d.predictions, veil(sports, d.spoil, now))).toBe(d.predictions)
    const seen = spoilOps.reveal(d, ['hier'])
    expect(settle(seen.predictions, veil(sports, seen.spoil, now))[0].result).toEqual({ score: [2, 1] })
    expect(spoilOps.off(seen).spoil).toBeUndefined()
  })
  it('réglage abîmé dans une sauvegarde', () => {
    expect(normalizeData({ version: 1, spoil: { seen: ['a', 3] } }).spoil).toEqual({ seen: ['a'] })
    expect(normalizeData({ version: 1 }).spoil).toBeUndefined()
  })
})

describe('temps de trajet', () => {
  const dinner: UserEvent = { id: 'd', section: 'sorties', title: 'Dîner', start: iso('2026-12-24T20:00'), travel: 50 }
  it('dit quand partir, dans l’agenda aussi', () => {
    expect(leaveLabel(dinner)).toBe('Pars à 19:10')
    expect(leaveLabel({ ...dinner, start: iso('2026-12-24T00:20') })).toBe('Pars la veille à 23:30')
    expect(leaveLabel({ ...dinner, allDay: true })).toBeUndefined()
    expect(buildAgenda({ events: [dinner] }).items[0].detail).toBe('🚗 Pars à 19:10')
    expect([travelLabel(50), travelLabel(60), travelLabel(75)]).toEqual(['50 min', '1 h', '1 h 15'])
  })
  it('ce qui vient : partir d’abord, puis commencer', () => {
    const call = { id: 'c', start: iso('2026-12-24T19:20') }
    const at = (t: string) => { const n = nextMove([call, dinner], new Date(`2026-12-24T${t}`)); return n && `${(n.item as { id: string }).id} ${n.leave}` }
    expect([at('14:20'), at('19:15'), at('19:21'), at('20:01')]).toEqual(['d true', 'd true', 'd false', undefined])
    const soon = (t: string) => { const now = new Date(`2026-12-24T${t}`); return leavingSoon(nextMove([dinner], now), now) }
    expect([soon('12:00'), soon('18:30')]).toEqual([false, true])
  })
  it('un billet accroché donne son trajet au match, un billet seul le garde', () => {
    const t: Ticket = { id: 't', kind: 'match', name: 'PSG – OM', day: '2026-12-26', eventId: 'm', travel: 40 }
    const m: SportEvent = { id: 'm', section: 'foot', title: 'PSG – OM', competition: 'Ligue 1', start: iso('2026-12-26T21:00') }
    expect(buildAgenda({ sports: [m], tickets: [t] }).items[0].detail).toBe('🚗 Pars à 20:20 · 🎟️ Billet · Ligue 1')
    expect(buildAgenda({ tickets: [{ ...t, eventId: undefined, time: '10:00' }] }).items[0].detail).toBe('🚗 Pars à 09:20 · Billet')
  })
  it('alerte du Calendrier de l’iPhone à l’heure de partir', () => {
    const e = { id: 'd', title: 'Dîner', start: dinner.start, travel: 50 }
    expect(alertsFor(e).slice(0, 3).map(([k, l]) => `${k} ${l}`)).toEqual(['depart À l’heure de partir', 'avantDepart 15 min avant de partir', '1h 1 h avant'])
    expect(icsOf(e, 'depart', now)).toContain('TRIGGER:-PT50M')
    expect(icsOf(e, 'avantDepart', now)).toContain('TRIGGER:-PT65M')
    expect(alertsFor({ ...e, travel: undefined })[0][0]).toBe('1h')
  })
})

describe('je suis libre quand', () => {
  const busy = (s: string, e: string, k: Slot['k'] = 'busy'): Slot => ({ s: iso(s), e: iso(e), k })
  // Jeudi : bureau. Vendredi soir pris, samedi libre, dimanche matin « maybe »
  const slots = [busy('2026-12-24T09:00', '2026-12-24T18:00'), busy('2026-12-25T09:00', '2026-12-25T18:00'), busy('2026-12-25T20:30', '2026-12-25T23:00'), busy('2026-12-27T10:00', '2026-12-27T11:00', 'maybe')]
  const free = freeTimes(slots, now, 4)
  it('seulement ce qui est vraiment libre et encore à venir', () => expect(free.map((f) => f.id)).toEqual(['2026-12-24-soir', '2026-12-26', '2026-12-27-aprem', '2026-12-27-soir']))
  it('se lit comme un vrai message', () => {
    expect(freeMessage(free, now)).toBe('Je suis libre ce soir, samedi toute la journée, dimanche aprèm ou dimanche soir. Tu me dis\u00a0?')
    expect(freeMessage([], now)).toBe('')
    expect(freeLabel({ id: 'x', day: '2027-01-05', parts: ['soir'] }, now)).toBe('mardi 5 au soir')
    expect(freeLabel({ id: 'x', day: '2026-12-25', parts: ['matin'] }, now)).toBe('demain matin')
  })
  it('trop tard pour ce soir à 22 h', () => expect(freeTimes([], new Date('2026-12-24T22:00'), 1)).toEqual([]))
})

describe('page voyage', () => {
  const t: Trip = { id: 't', name: 'Lisbonne', from: '2027-01-12', to: '2027-01-15', climate: 'doux', items: [] }
  it('où on en est', () => expect(['2026-12-24', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-18'].map((d) => tripWhen(t, d).label)).toEqual(['Départ dans 19 jours', 'Départ demain', 'Départ aujourd’hui', 'Jour 2 sur 4', 'Retour il y a 3 jours']))
  it('compte ses dépenses, pas les autres', () => {
    const tx = (id: string, amount: number, x: Partial<Transaction> = {}): Transaction => ({ id, date: '2027-01-13', kind: 'depense', amount, label: id, category: 'x', trip: 't', ...x })
    const l = [tx('vol', 120, { date: '2026-12-01' }), tx('resto', 40), tx('loyer', 800, { trip: undefined })]
    expect(tripMoney(t, l, '2027-01-13')).toMatchObject({ total: 160, perDay: undefined })
    expect(tripMoney(t, l, '2027-01-20').perDay).toBe(40)
    expect(tripOn([t], '2027-01-15')?.id).toBe('t')
    expect(tripOn([t], '2027-01-16')).toBeUndefined()
  })
  it('programme : billets et événements des jours du voyage, une fois chacun', () => {
    const agenda = buildAgenda({
      events: [{ id: 'fado', section: 'sorties', title: 'Fado', start: iso('2027-01-13T21:00') }, { id: 'sejour', section: 'sorties', title: 'Lisbonne', allDay: true, start: iso('2027-01-12T00:00'), end: iso('2027-01-15T23:59') }, { id: 'avant', section: 'sorties', title: 'Avant', start: iso('2027-01-10T21:00') }],
      sports: [{ id: 'psg', section: 'foot', title: 'PSG – OM', competition: 'L1', start: iso('2027-01-13T21:00') }], tickets: [{ id: 'vol', kind: 'avion', name: 'Paris → Lisbonne', day: '2027-01-12', time: '07:30' }],
    })
    expect(tripPlans(t, agenda).map((i) => i.id)).toEqual(['sejour', 'ticket-vol', 'fado'])
  })
})

describe('un mot par jour', () => {
  it('proposé le soir, jusqu’à ce que ce soit noté ; à 1 h du matin, c’est encore la veille', () => {
    expect([diaryTime({}, now), diaryTime({}, new Date('2026-12-24T21:00')), diaryTime({ '2026-12-24': 'x' }, new Date('2026-12-24T21:00')), diaryTime({ '2026-12-24': 'x' }, new Date('2026-12-25T01:00'))]).toEqual([false, true, false, false])
    expect(diaryDay(new Date('2026-12-25T01:00'))).toBe('2026-12-24')
  })
  it('s’écrit, se change, et s’enlève en le vidant', () => {
    const d = setWord(emptyData(), '2026-12-24', '  Repas de\nNoël ')
    expect(d.diary).toEqual({ '2026-12-24': 'Repas de Noël' })
    expect(setWord(d, '2026-12-24', ' ').diary).toEqual({})
  })
  it('quelques mots pour le bilan, répartis sur l’année', () => {
    const diary = Object.fromEntries(['2026-01-02', '2026-03-01', '2026-06-01', '2026-09-01', '2026-12-24', '2025-05-05'].map((d) => [d, d]))
    expect(someWords(diary, '2026').map((x) => x[0])).toEqual(['2026-01-02', '2026-06-01', '2026-12-24'])
  })
  it('dates abîmées écartées', () => expect(normalizeData({ version: 1, diary: { '2026-12-24': 'ok', '2026-13-40': 'non', '2026-12-23': 4 } }).diary).toEqual({ '2026-12-24': 'ok' }))
})

describe('F1 en direct', () => {
  // Forme relevée sur la vraie réponse d'ESPN (GP d'Abou Dabi 2026)
  const driver = (order: number, displayName: string) => ({ order, winner: false, athlete: { displayName, fullName: displayName } })
  const race = (status: object, competitors: object[] = [driver(2, 'Oscar Piastri'), driver(1, 'Max Verstappen')]) => ({
    events: [{ name: 'Etihad Airways Abu Dhabi Grand Prix', competitions: [
      { date: '2026-12-05T14:00Z', type: { abbreviation: 'Qual' }, status: { type: { state: 'post' } }, competitors: [driver(1, 'Lando Norris')] },
      { date: '2026-12-06T13:00Z', type: { abbreviation: 'Race' }, status, competitors }] }],
  })
  it('lit la course, pas les qualifs, dans l’ordre du classement', () => {
    expect(parseRace(race({ period: 23, type: { name: 'STATUS_IN_PROGRESS', state: 'in' } }), '2026-12-06T13:00:00Z')).toEqual({ state: 'in', lap: 23, rows: [{ pos: 1, name: 'Max Verstappen', short: 'Verstappen' }, { pos: 2, name: 'Oscar Piastri', short: 'Piastri' }] })
    expect(parseRace(race({ period: 58, type: { state: 'post' } }), '2026-12-06T13:00:00Z')).toMatchObject({ state: 'post', lap: undefined })
  })
  it('ne casse jamais : autre date, réponse vide ou incomplète', () => {
    expect(parseRace(race({}), '2026-11-29T13:00:00Z')).toBeNull()
    expect(parseRace({}, '2026-12-06T13:00:00Z')).toBeNull()
    expect(parseRace(race({}, [{ order: 1 }, { athlete: { displayName: 'X' } }]), '2026-12-06T13:00:00Z')).toEqual({ state: 'pre', lap: undefined, rows: [] })
  })
  it('PSG et Grand Prix le même soir : les deux sont suivis, pas la MotoGP', () => {
    const e = (id: string, section: SportEvent['section'], title: string, tag?: string): SportEvent => ({ id, section, title, tag, competition: 'x', start: iso('2026-12-24T13:00') })
    expect(liveEvents([e('psg', 'foot', 'PSG – OM'), e('gp', 'moto', 'GP du Qatar', 'F1'), e('mgp', 'moto', 'GP', 'MotoGP')], now).map((x) => x.id)).toEqual(['psg', 'gp'])
  })
})
