// Ponts, billets, menu, semaine à venir, trophées, souvenirs, profil parfum, défi pronos, sondage.
import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { episodeItems } from './episodes'
import { paperItems } from './pense'
import { bestBridge, bridges, restLabel, takeLabel } from './bridges'
import { emptyData, normalizeData } from './data'
import { duelMatches, duelRanking, type DuelView } from './duel'
import { menuItems, menuOps } from './menu'
import { familyOf, noteName, perfumeProfile } from './perfumes/profile'
import { pollCount } from './poll'
import { searchAll } from './search'
import { busySlots } from './share'
import { follow, sortTickets, ticketDetail, ticketLink, ticketsNow } from './tickets'
import { bridgesTaken, newTrophies, toCelebrate, TROPHIES, trophyStates } from './trophies'
import type { AppData, Dish, Perfume, Prediction, SportEvent, Ticket } from './types'
import { undoOf } from './undo'
import { weekAhead, weekMoment, weekStart } from './week'
import { defaultWork, planDays, withStatus } from './work'
import { factsOf, yearAgo } from './yearAgo'

const D = '2026-12-24'
const data = (x: Partial<AppData>): AppData => ({ ...emptyData(), ...x })
const psg = (id: string, start: string, title = 'PSG – OM', result?: string): SportEvent => ({ id, section: 'foot', title, start, competition: 'Ligue 1', result })

describe('ponts', () => {
  const l = bridges(defaultWork, '2026-12-28', '2027-12-31')
  const line = (h: string, w = defaultWork) => bridges(w, '2026-12-28', '2027-12-31').filter((b) => b.holidays.includes(h)).map((b) => [b.take.length, b.off, b.from, b.to])
  it('Ascension 2027 : 1 jour posé = 4 jours, 4 jours = 9', () => {
    expect(line('2027-05-06')).toEqual([[4, 9, '2027-05-01', '2027-05-09'], [1, 4, '2027-05-06', '2027-05-09']])
    expect(bestBridge(l)).toMatchObject({ take: ['2027-05-07'], off: 4 })
  })
  it('férié du lundi, du mercredi, et de Noël au jour de l’an', () => {
    expect(line('2027-03-29')).toEqual([[4, 9, '2027-03-27', '2027-04-04']])
    expect(line('2027-07-14').map((x) => x.slice(0, 2))).toEqual([[4, 9], [2, 5]])
    expect(line('2027-01-01')).toEqual([[4, 10, '2026-12-25', '2027-01-03']])
  })
  it('les jours déjà posés comptent comme du repos, et ne sont plus proposés', () => {
    const w = withStatus(defaultWork, { '2027-05-07': 'rtt' })
    expect(line('2027-05-06', w)).toEqual([[3, 9, '2027-05-01', '2027-05-09'], [5, 12, '2027-05-06', '2027-05-17']]) // jusqu'à la Pentecôte
    const all = bridges(withStatus(w, { '2027-05-03': 'conge', '2027-05-04': 'conge', '2027-05-05': 'conge' }), '2027-05-01', '2027-05-14')
    expect(all.every((b) => b.take[0] > '2027-05-09')).toBe(true)
    // Une demi-journée ne fait pas un jour de repos : le pont reste à prendre
    expect(line('2027-05-06', withStatus(defaultWork, { '2027-05-07': 'bureau/rtt' }))).toEqual(line('2027-05-06'))
    expect(line('2027-05-06', withStatus(defaultWork, { '2027-05-07': 'rtt/conge' }))).toEqual(line('2027-05-06', w))
  })
  it('un férié le week-end ne fait pas de pont', () => expect(l.some((b) => b.holidays.some((h) => ['2027-05-01', '2027-05-08', '2027-08-15'].includes(h)))).toBe(false))
  it('RTT d’abord, et annuler rend exactement les jours', () => {
    const b = bestBridge(l)!, d = data({ work: withStatus(defaultWork, { '2027-05-07': 'tt' }) })
    const after = { ...d, work: withStatus(d.work, planDays(d.work, b.take)) }
    expect(after.work.days).toEqual({ '2027-05-07': 'rtt' })
    const later = { ...after, work: withStatus(after.work, { '2027-06-01': 'conge' }) }
    expect(undoOf(d, after)(later).work.days).toEqual({ '2027-05-07': 'tt', '2027-06-01': 'conge' })
  })
  it('dates en clair', () => {
    expect(takeLabel(['2027-05-07'])).toBe('ven. 7 mai')
    expect(takeLabel(['2027-07-15', '2027-07-16'])).toBe('jeu. 15 et ven. 16 juil.')
    expect(takeLabel(['2027-03-30', '2027-03-31', '2027-04-01', '2027-04-02'])).toBe('du mar. 30 mars au ven. 2 avr.')
    expect(restLabel({ from: '2027-05-06', to: '2027-05-09' })).toBe('du jeu. 6 au dim. 9 mai')
  })
})

describe('billets', () => {
  const t = (x: Partial<Ticket> = {}): Ticket => ({ id: 't', kind: 'match', name: 'PSG – OM', day: '2026-12-26', time: '21:00', gate: 'K', seat: 'Bloc 215, place 12', ref: 'ABC123', ...x })
  const match = psg('m1', new Date('2026-12-27T17:00').toISOString())
  it('accroché à un match : suit sa date, et je suis occupé', () => {
    expect(follow(t({ eventId: 'm1' }), [match])).toMatchObject({ day: '2026-12-27', time: '17:00' })
    const a = buildAgenda({ sports: [match], tickets: [t({ eventId: 'm1' })] })
    expect(a.items).toHaveLength(1)
    expect(a.items[0]).toMatchObject({ id: 'm1', dispo: 'busy' })
    expect(a.items[0].detail).toContain('Porte K')
    expect(JSON.stringify(busySlots(a.items, new Date('2026-12-26T10:00')))).not.toMatch(/PSG|Porte|ABC/)
  })
  it('sans événement (ou match disparu) : sa propre ligne', () => {
    const a = buildAgenda({ tickets: [t({ kind: 'train', name: 'Paris → Lyon', eventId: 'perdu', time: '23:30', end: '01:10' })] })
    expect(a.items[0]).toMatchObject({ id: 'ticket-t', title: '🚄 Paris → Lyon', dispo: 'busy', end: new Date('2026-12-27T01:10').toISOString() })
    const whole = buildAgenda({ tickets: [t({ time: undefined })] }).items[0]
    expect([whole.allDay, whole.dispo]).toEqual([true, undefined])
  })
  it('accueil : le jour J jusqu’à la fin, et la veille au soir pour le matin', () => {
    const l = [t(), t({ id: 'train', kind: 'train', day: '2026-12-27', time: '07:12' })]
    const at = (s: string) => ticketsNow(l, [], new Date(s)).map((x) => x.id)
    expect([at('2026-12-25T20:00'), at('2026-12-26T09:00'), at('2026-12-26T19:00'), at('2026-12-26T23:30')]).toEqual([[], ['t'], ['t', 'train'], ['train']])
    expect(sortTickets(l, [], new Date('2026-12-27T00:00')).past.map((x) => x.id)).toEqual(['t'])
  })
  it('détail et lien', () => {
    expect(ticketDetail(t())).toBe('Porte K · Bloc 215, place 12 · Résa ABC123')
    expect(ticketDetail(t({ kind: 'train', gate: '14', seat: '52', ref: undefined }))).toBe('Voiture 14 · Place 52')
    expect(ticketDetail(t({ gate: 'porte K', seat: undefined }))).toBe('porte K · Résa ABC123')
    expect([ticketLink({ url: 'javascript:alert(1)' }), ticketLink({ url: 'https://billets.psg.fr/x' }), ticketLink({})]).toEqual([undefined, 'https://billets.psg.fr/x', undefined])
  })
  it('retrouvé par la recherche', () => expect(searchAll(data({ tickets: [t()] }), [], 'abc123')[0]).toMatchObject({ section: 'pense', sub: 'billets' }))
})

describe('menu de la semaine', () => {
  const dishes: Dish[] = [{ id: 'a', name: 'Bolo', items: ['pâtes', 'oignon'] }, { id: 'b', name: 'Curry', items: ['riz', 'Oignon'] }]
  const days = ['2026-12-24', '2026-12-25', '2026-12-26']
  it('choisir, retirer, tout mettre dans les courses sans doublon', () => {
    const m = menuOps.toggle(menuOps.toggle({}, days[0], 'a'), days[1], 'b')
    expect(menuItems(m, dishes, days)).toEqual(['pâtes', 'oignon', 'riz'])
    expect(menuOps.toggle(m, days[0], 'a')).toEqual({ [days[1]]: ['b'] })
    expect(menuItems({ [days[0]]: ['supprimé'] }, dishes, days)).toEqual([])
  })
  it('remplir au hasard : les jours vides seulement, sans répéter tant que possible', () => {
    const m = menuOps.fill({ [days[1]]: ['a'] }, dishes, days, () => 0)
    expect(m[days[1]]).toEqual(['a'])
    expect(m[days[0]]).toEqual(['b'])
    expect(Object.keys(m)).toHaveLength(3)
    const three = [...dishes, { id: 'c', name: 'Tacos', items: [] }], week = ['24', '25', '26', '27', '28', '29', '30'].map((x) => `2026-12-${x}`)
    for (const r of [0, 0.3, 0.6, 0.99]) { const l = week.map((x) => menuOps.fill({}, three, week, () => r)[x][0]); expect(l.some((x, i) => x === l[i - 1])).toBe(false) }
    expect(menuOps.fill({}, [], days)).toEqual({})
    expect(menuOps.clear(m, days)).toEqual({})
  })
})

describe('la semaine qui vient', () => {
  it('du lundi au dimanche quand on la regarde le dimanche', () => {
    expect([weekStart('2026-12-27'), weekStart('2026-12-24')]).toEqual(['2026-12-28', '2026-12-24'])
    expect(['2026-12-27T15:00', '2026-12-27T16:00', '2026-12-28T09:00', '2026-12-28T10:00'].map((x) => weekMoment(new Date(x)))).toEqual([false, true, true, false])
  })
  it('rendez-vous, matchs, argent, préparatifs', () => {
    const d = data({
      events: [{ id: 'e', section: 'sorties', title: 'Resto', start: new Date('2026-12-29T20:00').toISOString() }],
      tasks: [{ id: 'old', date: '2026-12-26', text: 'Mail', done: false }, { id: 'ok', date: '2026-12-26', text: 'Fait', done: true }],
      recurrings: [{ id: 'r', kind: 'depense', label: 'Loyer', amount: 800, category: '🏠 Logement', frequency: 'mensuel', start: '2026-01-01' }],
      trips: [{ id: 'v', name: 'Lisbonne', from: '2027-01-02', to: '2027-01-04', climate: 'doux', items: [{ id: '1', name: 'Slip' }] }],
      chores: [{ id: 'c', name: 'Draps', every: 14, done: ['2026-12-18'] }],
      dishes: [{ id: 'a', name: 'Bolo', items: ['pâtes'] }], menu: { '2026-12-30': ['a'] },
      work: withStatus(defaultWork, { '2026-12-31': 'conge' }),
    })
    const a = buildAgenda({ events: d.events, sports: [psg('m', new Date('2027-01-03T20:45').toISOString())] })
    const w = weekAhead(d, a, '2026-12-28')
    expect([w.to, w.plans, w.matches, w.out]).toEqual(['2027-01-03', 1, 1, 800])
    expect(w.prep.map((p) => p.title)).toEqual(['Mail', '🧳 Lisbonne dans 5 jours', 'Draps'])
    expect(w.days.map((x) => x.tag)).toEqual([undefined, undefined, undefined, '🌴 Congé', '🎉 Jour de l’an', undefined, undefined])
    expect(w.days[2].menu).toEqual(['Bolo'])
  })
  it('un épisode ou un papier s’affiche dans son jour, sans compter comme un rendez-vous', () => {
    const papers = [{ id: 'p', name: 'Passeport', due: '2026-12-30', before: 30 }], medias = [{ id: 'm', kind: 'serie' as const, title: 'Lupin', status: 'en-cours' as const }]
    const extra = [...paperItems(papers), ...episodeItems(medias, [['Lupin', '', 2021, [['2026-12-29', 4, 2], ['2026-12-30', 4, 3]]]], '2026-12-28')]
    const w = weekAhead(data({ papers, medias }), buildAgenda({ extra }), '2026-12-28')
    expect([w.plans, w.matches, w.days.map((d) => d.items.length)]).toEqual([0, 0, [0, 1, 2, 0, 0, 0, 0]])
  })
})

describe('trophées', () => {
  const log = (from: number, n: number, id = 'p') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2026-11-${String(from + i).padStart(2, '0')}`, id]))
  const value = (id: string, d: AppData, day = D) => TROPHIES.find((t) => t.id === id)!.value(d, day)
  it('suites de jours : un trou ou « aucun » coupe', () => {
    expect(value('parfum7', data({ perfumeLog: { ...log(1, 5), ...log(7, 7) } }))).toBe(7)
    expect(value('parfum7', data({ perfumeLog: { ...log(1, 7), '2026-11-04': 'aucun' } }))).toBe(3)
    expect(value('fidele', data({ perfumeLog: { ...log(1, 4), '2026-11-05': 'p+q', ...log(6, 2) } }))).toBe(7)
    expect(value('cameleon', data({ perfumeLog: Object.fromEntries(['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g', 'h'].map((x, i) => [`2026-11-0${i + 1}`, x])) }))).toBe(8)
  })
  it('paire portée, pronos, ponts', () => {
    const wears = [{ id: 's', name: 'Samba', kind: 'sneakers' as const, addedAt: D }, { id: 'h', name: 'Hoodie', kind: 'haut' as const, addedAt: D }]
    expect(value('paire50', data({ wears, wearLog: { '2026-11-01': 'h+s', '2026-11-02': 'h', '2026-11-03': 'h' } }))).toBe(1)
    const p: Prediction = { id: '1', kind: 'psg', title: '', start: D, score: [2, 1], result: { score: [2, 1] } }
    expect([value('devin', data({ predictions: [p, { ...p, score: [0, 3] }] })), value('exact', data({ predictions: [p] }))]).toEqual([1, 1])
    const work = withStatus(defaultWork, { '2027-05-07': 'rtt', '2027-06-09': 'conge', '2027-11-12': 'rtt' })
    expect([bridgesTaken(data({ work }), '2027-12-01'), bridgesTaken(data({ work }), '2027-06-30')]).toEqual([2, 1])
    expect([bridgesTaken(data({ work: withStatus(defaultWork, { '2027-05-07': 'rtt/bureau' }) }), '2027-12-01'), bridgesTaken(data({ work: withStatus(defaultWork, { '2027-05-07': 'rtt/conge' }) }), '2027-12-01')]).toEqual([0, 1])
  })
  it('débloqué une fois pour toutes, fêté une fois', () => {
    const d = data({ medias: [], perfumes: [{ id: 'x', name: 'X', brand: '', list: 'collection', notes: { top: '', heart: '', base: '' }, seasons: [], moments: [], addedAt: D, finished: { date: D, rebuy: 'non' } }] })
    expect(newTrophies(d, D)).toEqual(['flacon'])
    const got = { ...d, trophies: { flacon: { at: D } } }
    expect([newTrophies(got, D), toCelebrate(got).map((t) => t.id)]).toEqual([[], ['flacon']])
    const lost = { ...got, perfumes: [], trophies: { flacon: { at: D, seen: true } } }
    expect([toCelebrate(lost), trophyStates(lost, D).find((s) => s.t.id === 'flacon')!.at]).toEqual([[], D])
  })
  it('chaque trophée se calcule sur une app vide, ids uniques', () => {
    expect(trophyStates(emptyData(), D).every((s) => s.value === 0)).toBe(true)
    expect(new Set(TROPHIES.map((t) => t.id)).size).toBe(TROPHIES.length)
  })
})

describe('il y a un an', () => {
  const d = data({
    perfumes: [{ id: 'p', name: 'Sauvage', brand: 'Dior', list: 'collection', notes: { top: '', heart: '', base: '' }, seasons: [], moments: [], addedAt: D }],
    perfumeLog: { '2025-12-24': 'p', '2026-11-24': 'p' }, compliments: { '2025-12-24': 2 },
    predictions: [{ id: 'm', kind: 'psg', title: 'PSG – OM', start: new Date('2025-12-24T21:00').toISOString(), score: [1, 0], result: { score: [3, 1] } }],
    events: [{ id: 'b', section: 'sorties', title: '🎂 Anniversaire Léa', repeat: 'an', allDay: true, start: new Date('2020-12-24T00:00').toISOString() }],
  })
  it('un an d’abord, sinon le souvenir le plus proche ; rien d’inventé', () => {
    expect(yearAgo(d, D)).toEqual({ day: '2025-12-24', label: 'Il y a un an', facts: [{ icon: '⚽', text: 'PSG 3–1 OM' }, { icon: '🌸', text: 'Tu portais Sauvage (2 compliments)' }] })
    expect(yearAgo(data({ perfumes: d.perfumes, perfumeLog: { '2026-11-24': 'p' } }), D)).toMatchObject({ label: 'Il y a un mois' })
    expect(yearAgo(emptyData(), D)).toBeUndefined()
    expect(factsOf(data({ perfumeLog: { [D]: 'aucun' } }), D)).toEqual([])
  })
})

describe('profil parfum', () => {
  const p = (id: string, notes: Partial<Perfume['notes']>, x: Partial<Perfume> = {}): Perfume => ({ id, name: id, brand: 'Dior', list: 'collection', notes: { top: '', heart: '', base: '', ...notes }, seasons: ['Hiver'], moments: [], addedAt: D, ...x })
  it('familles', () => {
    const f = { 'poivre rose': 'epice', 'bois de rose': 'boise', 'rose de Damas': 'floral', 'fleur d’oranger': 'floral', orange: 'agrumes', pamplemousse: 'agrumes', 'mousse de chêne': 'boise', ambrette: 'musque', ambroxan: 'ambre', 'thé noir': 'frais', acajou: 'boise', 'baies de cajou': 'fruite', tabac: 'cuir', 'fève tonka': 'gourmand', lavande: 'aromatique', 'fleur de pêcher': 'floral' }
    expect(Object.fromEntries(Object.keys(f).map((n) => [n, familyOf(n)]))).toEqual(f)
    expect(['Bergamote de Calabre', 'bois de santal', 'poivre rose', 'violette (feuille)'].map(noteName)).toEqual(['Bergamote', 'Santal', 'Poivre rose', 'Violette'])
  })
  it('pesé par les jours portés ; ce qui manque vient du catalogue, sans ce que tu as déjà', () => {
    const mine = [p('a', { top: 'cèdre, santal' }), p('b', { top: 'vanille' }), p('c', { top: 'vanille, rose' })]
    expect(perfumeProfile(mine.slice(0, 2), {})).toBeUndefined()
    expect(perfumeProfile(mine, {})!.families[0].family).toBe('gourmand')
    const r = perfumeProfile(mine, { '2026-12-01': 'a', '2026-12-02': 'a', '2026-12-03': 'a' }, [{ brand: 'X', name: 'Mer', notes: { top: 'notes marines', heart: '', base: 'santal' } }, { brand: 'Dior', name: 'a', notes: { top: 'algues', heart: '', base: '' } }])!
    expect([r.families[0].family, r.notes[0].name, r.count, r.days]).toEqual(['boise', 'Cèdre', 3, 3])
    expect(r.missing[0]).toEqual({ family: 'frais', idea: { name: 'Mer', brand: 'X' } })
    expect(r.seasons).toEqual(['Printemps', 'Été', 'Automne'])
  })
})

it('annuler : menu effacé et défi fermé', () => {
  const b = ['b'], d = data({ menu: { [D]: ['a'], '2026-12-25': b }, challenge: { since: D } }), after = { ...d, menu: { '2026-12-25': b }, challenge: undefined }
  expect(undoOf(d, after)({ ...after, menu: { '2026-12-25': ['b', 'c'] } })).toMatchObject({ menu: { [D]: ['a'], '2026-12-25': ['b', 'c'] }, challenge: { since: D } })
})

describe('défi pronos', () => {
  const now = new Date('2026-12-24T12:00:00Z')
  it('publie seulement les matchs du PSG depuis l’ouverture, et les prochains', () => {
    const sports = [psg('vieux', '2026-12-01T20:00:00Z', 'PSG – Lyon', '1–0'), psg('hier', '2026-12-23T20:00:00Z', 'Lens – PSG', '1–2'), psg('demain', '2026-12-25T20:00:00Z'), psg('loin', '2027-03-01T20:00:00Z'), { ...psg('om', '2026-12-26T20:00:00Z', 'OM – Lyon') }]
    const pred: Prediction[] = [{ id: 'demain', kind: 'psg', title: 'PSG – OM', start: '2026-12-25T20:00:00Z', score: [3, 0] }, { id: 'gp', kind: 'gp', title: 'GP', start: '2026-12-25T20:00:00Z', podium: ['a', 'b', 'c'] }]
    const l = duelMatches(sports, pred, '2026-12-20', now)
    expect(l.map((m) => [m.id, m.pick, m.result])).toEqual([['hier', null, [1, 2]], ['demain', [3, 0], null]])
    expect(Object.keys(l[0]).sort()).toEqual(['id', 'pick', 'result', 'start', 'title'])
  })
  it('classement : points, scores exacts, égalités', () => {
    const m = (id: string, pick: [number, number] | null, result: [number, number] | null) => ({ id, title: '', start: '', pick, result, ready: !!pick, count: 0 })
    const k = (p: string, id: string, a: number, b: number) => ({ p, n: p.toUpperCase(), m: id, a, b, me: p === 'sam' })
    const v: Pick<DuelView, 'matches' | 'picks'> = { matches: [m('1', [2, 0], [2, 1]), m('2', [1, 1], [3, 0]), m('3', [1, 0], null)], picks: [k('sam', '1', 2, 1), k('lea', '1', 1, 0), k('lea', '2', 4, 1), k('max', '1', 2, 1), k('sam', '3', 1, 0)] }
    expect(duelRanking(v, 'Mololo').map((r) => [r.place, r.name, r.points, r.played])).toEqual([[1, 'LEA', 4, 2], [2, 'MAX', 3, 1], [2, 'SAM', 3, 1], [4, 'Mololo', 1, 2]])
  })
})

it('sondage : la date en tête', () => {
  const slot = { start: '', end: '' }, v = (n: string, s: number[]) => ({ n, s, me: false })
  expect(pollCount([slot, slot, slot], [v('Sam', [0, 2]), v('Léa', [2]), v('Max', [])]).map((r) => [r.who, r.best])).toEqual([[['Sam'], false], [[], false], [['Sam', 'Léa'], true]])
  expect(pollCount([slot, slot], []).some((r) => r.best)).toBe(false)
})

it('sauvegarde abîmée ou d’avant : tout reste lisible', () => {
  const d = normalizeData({ version: 1, tickets: [{ id: 't', day: '', kind: 'x' }], polls: [{ id: 'p', slots: [{ start: 'x' }] }, { id: 'q', slots: [{ start: '2026-12-24T10:00:00Z', end: '2026-12-24T12:00:00Z' }, null] }], menu: { [D]: ['a'], x: ['b'], '2026-12-25': 'c' }, trophies: { a: { at: D }, b: null }, challenge: { since: '' } }, D)
  expect([d.tickets[0].day, d.tickets[0].kind, d.polls.map((p) => p.slots.length), d.menu, Object.keys(d.trophies), d.challenge]).toEqual([D, 'autre', [1], { [D]: ['a'] }, ['a'], undefined])
  expect(normalizeData({ version: 1 }).tickets).toEqual([])
})
