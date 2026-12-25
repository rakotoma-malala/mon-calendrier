import { describe, expect, it } from 'vitest'
import { dailyLeft, limitState } from './budget/logic'
import { emptyData } from './data'
import { parseLive } from './espn'
import { readReaction, rivals, withReaction } from './fun'
import { monthRecap, psgResult } from './monthRecap'
import { another, rankPerfumes } from './perfumes/suggest'
import { nextEpisode, nextSeason } from './progress'
import { radioLine, radioLines, type RadioContext } from './radio'
import { liveEvents, specialDay } from './special'
import { backupDue } from './storage'
import { finishLine, tally } from './tasks'
import type { Perfume, SportEvent } from './types'

const espn = (status: unknown, extra: object = {}) => ({ header: { competitions: [{ status, competitors: [
  { homeAway: 'home', score: '1', team: { id: '84', displayName: 'Mallorca' } }, { homeAway: 'away', score: '2', team: { id: '160', displayName: 'Paris Saint-Germain', shortDisplayName: 'PSG' } }], details: [
  { clock: { displayValue: "21'" }, scoringPlay: true, team: { id: '84' }, participants: [{ athlete: { displayName: 'Zito Luvumbo' } }] },
  { clock: { displayValue: "40'" }, scoringPlay: true, ownGoal: true, team: { id: '160' }, participants: [{ athlete: { displayName: 'Jan Virgili' } }] },
  { clock: { displayValue: "50'" }, redCard: true, team: { id: '84' }, participants: [{ athlete: { displayName: 'Raíllo' } }] }], ...extra }] } })

describe('direct du PSG', () => {
  const inPlay = { state: 'in', name: 'STATUS_SECOND_HALF', detail: "67'" }
  it('score, minute, buteurs, rouge', () => {
    const l = parseLive(espn({ type: inPlay }))!
    expect(l).toMatchObject({ state: 'in', clock: "67'", home: { score: 1, us: false }, away: { name: 'PSG', score: 2, us: true } })
    expect(l.facts.map((f) => [f.who, f.min, f.us, f.kind])).toEqual([['Luvumbo', "21'", false, 'but'], ['Virgili', "40'", true, 'csc'], ['Raíllo', "50'", false, 'rouge']])
  })
  it('horloge à part, temps additionnel, mi-temps, fin, reporté, champs absents', () => {
    const clock = (s: unknown) => parseLive(espn(s))!.clock
    expect(clock({ displayClock: "45'+2'", type: { state: 'in', detail: '1st Half' } })).toBe("45'+2'")
    expect(clock({ type: { state: 'in', name: 'STATUS_HALFTIME', detail: 'HT' } })).toBe('Mi-temps')
    expect(clock({ type: { state: 'post', completed: true, name: 'STATUS_FULL_TIME' } })).toBe('Terminé')
    expect(clock({ type: { state: 'post', completed: true, name: 'STATUS_FINAL_PEN' } })).toBe('Terminé aux tirs au but')
    expect(parseLive(espn({ type: { state: 'post', completed: false, name: 'STATUS_POSTPONED' } }))!.state).toBe('off')
    expect(parseLive(espn({ type: { state: 'in' } }))!.clock).toBe('')
    expect(parseLive(espn(undefined, { details: undefined }))).toMatchObject({ state: 'pre', facts: [] })
    expect(parseLive({})).toBeNull()
  })
  it('match à suivre : commencé, PSG, sans résultat officiel, moins de 12 h', () => {
    const e = (title: string, start: string, result?: string) => ({ section: 'foot' as const, title, start: new Date(start).toISOString(), result })
    const now = new Date('2026-12-24T22:00')
    expect(liveEvents([e('Lens – Lille', '2026-12-24T21:00'), e('PSG – OM', '2026-12-24T21:00')], now).map((x) => x.title)).toEqual(['PSG – OM'])
    expect(liveEvents([e('PSG – OM', '2026-12-24T21:00', '2–1'), e('PSG – Nice', '2026-12-24T22:30'), e('PSG – Metz', '2026-12-24T09:00')], now)).toEqual([])
  })
})

describe('accueil', () => {
  const sports = [{ section: 'foot', title: 'Lens – Paris Saint-Germain', start: new Date('2026-12-24T21:00').toISOString() }, { section: 'moto', title: 'GP de Monaco', start: new Date('2026-12-27T14:00').toISOString() }] as SportEvent[]
  const ctx = (p: Partial<RadioContext> = {}): RadioContext => ({ day: '2026-12-16', hour: 9, left: [], total: 0, tasks: { todo: 0, done: 0 }, work: 'bureau', birthdays: [], tomorrow: 0, ...p })
  it('jours spéciaux', () => {
    expect(['2026-12-24', '2026-12-27', '2027-04-26', '2026-12-25'].map((d) => specialDay(d, sports)?.kind)).toEqual(['psg', 'gp', 'fete', undefined])
  })
  it('radio : le match d’abord, puis selon la journée ; toucher fait le tour', () => {
    const match = { special: specialDay('2026-12-24', sports), day: '2026-12-24' }
    expect(radioLine(ctx(match))).toMatch(/Lens – Paris Saint-Germain à 21:00/)
    expect(radioLine(ctx({ ...match, hour: 22 }))).toMatch(/coup de sifflet/)
    expect(radioLine(ctx({ ...match, birthdays: ['Anniversaire Léa'] }))).toMatch(/Anniversaire Léa/)
    const four = Array(4).fill({ title: 'x', time: '10:00' })
    expect(radioLines(ctx({ left: four, total: 4 }))[0]).toBe('Box, box. 4 trucs aujourd\'hui, on gère les pneus.')
    expect(radioLines(ctx({ left: four, total: 5 }))[0]).toMatch(/Encore 4/)
    const all = radioLines(ctx({ tasks: { todo: 3, done: 0 } }))
    expect(new Set(all.map((_, i) => radioLine(ctx({ tasks: { todo: 3, done: 0 } }), i))).size).toBe(all.length)
  })
  it('drapeau à damier : dernière tâche cochée seulement', () => {
    const t = (id: string, done: boolean, date = '2026-12-24') => ({ id, date, text: id, done })
    const T = (...l: ReturnType<typeof t>[]) => tally(l, '2026-12-24')
    expect(finishLine(T(t('a', true), t('b', false)), T(t('a', true), t('b', true)))).toBe(true)
    expect(finishLine(T(t('a', true), t('b', false)), T(t('a', true)))).toBe(false) // supprimée
    expect(finishLine(T(t('a', true)), T(t('a', true), t('c', true)))).toBe(false) // ajoutée déjà faite
    expect(finishLine(T(t('a', false)), tally([t('a', true)], '2026-12-25'))).toBe(false)
  })
  it('rappel de sauvegarde : jamais fait, puis tous les 15 jours, repoussable', () => {
    expect(backupDue(undefined, undefined, '2026-12-24')).toBe(true)
    expect(backupDue('2026-12-10', undefined, '2026-12-24')).toBe(false)
    expect(backupDue('2026-12-09', undefined, '2026-12-24')).toBe(true)
    expect(backupDue(undefined, '2026-12-27', '2026-12-26')).toBe(false)
    expect(backupDue(undefined, '2026-12-27', '2026-12-27')).toBe(true)
  })
})

describe('parfum proposé', () => {
  const p = (name: string, seasons: string[], moments: string[] = []): Perfume => ({ id: name, name, brand: '', list: 'collection', notes: { top: '', heart: '', base: '' }, seasons, moments, addedAt: '' })
  const all = [p('Été', ['Été']), p('Oud', ['Hiver'], ['Soirée']), p('Propre', ['Hiver'], ['Bureau'])]
  const log = { '2026-12-10': 'Oud', '2026-12-12': 'Propre' }
  it('saison, journée prévue, temps depuis la dernière fois', () => {
    expect(rankPerfumes(all, log, '2026-12-24', { evening: 'Dîner' })[0]).toEqual({ p: all[1], why: 'de saison, parfait pour «\u00a0Dîner\u00a0», pas porté depuis 14 jours' })
    expect(rankPerfumes(all, log, '2026-12-24', { office: true })[0].p.name).toBe('Propre')
    expect(rankPerfumes(all, { ...log, '2026-12-23': 'Oud' }, '2026-12-24', { evening: 'Dîner' })[0].p.name).not.toBe('Oud')
  })
  it('tirage : jamais deux fois le même de suite, tout le monde passe', () => {
    const r = rankPerfumes(all, log, '2026-12-24')
    let seen = [r[0].p.id]
    for (let i = 0; i < 2; i++) seen = [...seen, another(r, seen, () => 0)!.p.id]
    expect(new Set(seen).size).toBe(3)
    expect(another(r, seen, () => 0)!.p.id).not.toBe(seen.at(-1))
  })
})

describe('quotidien', () => {
  it('reste par jour, aujourd’hui compris ; rien sans revenu', () => {
    expect(dailyLeft({ revenus: 2000, revPrevu: 0, soldeFin: 160 }, '2026-12-24')).toEqual({ perDay: 20, days: 8, left: 160 })
    expect(dailyLeft({ revenus: 0, revPrevu: 0, soldeFin: -50 }, '2026-12-24')).toBeNull()
  })
  it('plafonds', () => {
    expect([79, 80, 100, 130].map((n) => limitState(n, 100).level)).toEqual(['ok', 'near', 'near', 'over'])
    expect(limitState(130, 100).over).toBe(30)
  })
  it('+1 épisode', () => {
    expect(['', 'S2E5', 'S2E9', 's01e09', 'Épisode 12', 'E3 (VOST)', 'début'].map(nextEpisode)).toEqual(['S1E1', 'S2E6', 'S2E10', 's01e10', 'Épisode 13', 'E4 (VOST)', 'début E1'])
    expect(['S2E10', 'Saison 3 épisode 2', 'E4', ''].map(nextSeason)).toEqual(['S3E1', 'S4E1', null, null])
  })
  it('records lus dans les petits mots', () => {
    expect(readReaction(withReaction('Salut', 196))).toBe(196)
    expect(readReaction('Salut')).toBeNull()
    expect(rivals([{ name: 'Sam', message: withReaction('', 300) }, { name: 'Léa', message: withReaction('', 210) }, { name: 'Sam', message: withReaction('', 250) }, { name: 'Max' }])).toEqual([{ name: 'Léa', ms: 210 }, { name: 'Sam', ms: 250 }])
  })
})

describe('bilan du mois', () => {
  it('résultat vu du PSG', () => {
    expect(psgResult({ title: 'Lens – Paris Saint-Germain', result: '1–2' })).toEqual({ gf: 2, ga: 1, r: 'V' })
    expect(psgResult({ title: 'PSG – OM', result: '0–3' })).toMatchObject({ r: 'D' })
    expect(psgResult({ title: 'PSG – OM' })).toBeNull()
  })
  it('seulement le mois demandé, rien d’inventé', () => {
    const d = { ...emptyData(), perfumes: [{ id: 'o', name: 'Oud' }] as never, perfumeLog: { '2026-12-01': 'o', '2026-12-02': 'o+x', '2026-11-30': 'x' },
      medias: [{ id: 'f', kind: 'film' as const, title: 'F1', status: 'termine' as const, rating: 5, finishedAt: '2026-12-03' }],
      events: [{ id: 'e', section: 'sorties' as const, title: 'Sport', start: new Date('2026-12-01T19:00').toISOString(), repeat: 'semaine' as const }, { id: 'r', section: 'sorties' as const, title: 'RDV', rdv: 'z', start: new Date('2026-12-05T19:00').toISOString() }] }
    const sports = [{ id: '1', section: 'foot', title: 'PSG – OM', competition: '', start: new Date('2026-12-06T21:00').toISOString(), result: '3–1' }] as SportEvent[]
    expect(monthRecap(d, sports, '2026-12', '2026-12-10')).toMatchObject({
      perfume: { name: 'Oud', days: 2, different: 2 }, psg: { v: 1, n: 0, d: 0, gf: 3, ga: 1 }, outings: { total: 3, rdv: 1 }, medias: { films: 1, best: { title: 'F1' } }, money: undefined, tasks: 0,
    })
    expect(monthRecap(emptyData(), [], '2026-10', '2026-12-10')).toMatchObject({ perfume: undefined, psg: undefined, money: undefined, outings: { total: 0 } })
  })
})
