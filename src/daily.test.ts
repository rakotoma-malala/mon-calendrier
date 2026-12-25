import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { emptyData, normalizeData } from './data'
import { since, span, until } from './dates'
import { birthdayEvent, birthdays, birthMask, birthText, choreState, debtTotals, doneOn, editBirthday, parseBirth, isFor, paperItems, paperState, personOf, reminders } from './pense'
import { complimentRank, neglected, pricePerWear } from './perfumes/log'
import { rankPerfumes } from './perfumes/suggest'
import { drawOther } from './draw'
import { radioLine } from './radio'
import { searchAll } from './search'
import { bareName, shoppingOps, usualsLeft, type Shop } from './shopping'
import { drawIdea, eveningIdeas, freeTonight } from './tonight'
import { undoOf } from './undo'
import { parseCities, parseWeather, rainToday, seasonsFor, sky, weatherAt } from './weather'
import { busySlots } from './share'
import type { AppData, Perfume } from './types'

const D = '2026-12-24'
const iso = (s: string) => new Date(s).toISOString()

describe('durées en clair', () => {
  it('jours, semaines, mois, ans', () => {
    expect([1, 13, 14, 35, 60, 180, 329, 365, 730].map(span)).toEqual(['1 jour', '13 jours', '2 semaines', '5 semaines', '2 mois', '6 mois', '11 mois', '1 an', '2 ans'])
    expect([since(D, D), since('2026-12-23', D), since('2026-11-19', D), until('2026-12-25', D), until('2027-06-24', D), until('2026-12-20', D)]).toEqual(['aujourd’hui', 'hier', 'il y a 5 semaines', 'demain', 'dans 6 mois', 'il y a 4 jours'])
  })
})

describe('pense-bête', () => {
  const c = (done: string[], every?: number) => ({ id: 'c', name: 'Coiffeur', done, every })
  it('à refaire : à temps, le jour même, en retard, jamais noté', () => {
    expect(choreState(c(['2026-12-10'], 35), D)).toMatchObject({ due: false, label: 'il y a 2 semaines', next: 'à refaire dans 3 semaines' })
    expect(choreState(c(['2026-11-19'], 35), D)).toMatchObject({ due: true, next: 'c’est le moment' })
    expect(choreState(c(['2026-11-10'], 35), D).next).toBe('9 jours de retard')
    expect(choreState(c([], 35), D)).toMatchObject({ due: false, label: 'jamais noté', next: undefined })
    expect(choreState(c(['2020-01-01']), D).due).toBe(false)
    expect(choreState(c(['2026-10-01', '2026-11-01', '2026-12-01']), D).pace).toBe('en moyenne 4 semaines entre deux')
    expect(doneOn(c(['2026-12-24', '2026-12-01']), D)).toEqual(['2026-12-01', D])
  })
  it('papiers : prévenu à temps, date passée, dans l’agenda sans rendre occupé', () => {
    const p = { id: 'p', name: 'Passeport', due: '2027-05-01', before: 180 }
    expect(paperState(p, D)).toMatchObject({ soon: true, late: false, label: 'dans 4 mois' })
    expect(paperState({ ...p, before: 30 }, D).soon).toBe(false)
    expect(paperState({ ...p, due: '2026-12-20' }, D)).toMatchObject({ late: true, label: 'passé il y a 4 jours' })
    const agenda = buildAgenda({ extra: paperItems([{ ...p, due: '2026-12-26' }]) })
    expect(agenda.day('2026-12-26').allDay[0].title).toBe('📄 Passeport')
    expect(busySlots(agenda.items, new Date('2026-12-24T10:00'), 14)).toEqual([])
  })
  it('anniversaires : prénom lu dans le titre, prochaine date, année suivante', () => {
    expect(['Anniversaire de Léa', '🎂 Anniversaire Léa', 'Anniv’ Léa', 'anniv de la cousine', "Anniversaire d'Inès"].map(personOf)).toEqual(['Léa', 'Léa', 'Léa', 'cousine', 'Inès'])
    const l = birthdays([birthdayEvent('a', 'Léa', { day: '1998-01-02' }), birthdayEvent('b', 'Sam', { day: '2026-12-20' })], D)
    expect(l.map((b) => [b.who, b.day, b.days])).toEqual([['Léa', '2027-01-02', 9], ['Sam', '2027-12-20', 361]])
    expect([isFor('lea', '🎂 Anniversaire Léa M.'), isFor('Lé', '🎂 Anniversaire Léa'), isFor('', 'x')]).toEqual([true, false, false])
  })
  it('accueil : papiers, cadeaux 2 semaines avant, choses à refaire ; rien de trop', () => {
    const d = (p: Partial<AppData>) => ({ ...emptyData(), ...p })
    const events = [birthdayEvent('a', 'Léa', { day: '1998-01-02' }), birthdayEvent('b', 'Sam', { day: '1999-02-20' })]
    const gift = { id: 'g', who: 'Léa', idea: 'Un livre', addedAt: D }
    expect(reminders(d({ events, gifts: [gift] }), D)).toEqual([{ id: 'a', kind: 'cadeaux', title: '🎁 Anniversaire Léa dans 9 jours', detail: 'Tes idées : Un livre' }])
    expect(reminders(d({ events }), D)[0].detail).toMatch(/Aucune idée/)
    expect(reminders(d({ events, gifts: [{ ...gift, givenAt: '2026-12-23' }] }), D)).toEqual([])
    // Un événement annuel qui n'est pas un anniversaire ne réclame pas de cadeau
    expect(reminders(d({ events: [{ ...events[0], title: 'Fête du village' }] }), D)).toEqual([])
    expect(reminders(d({ chores: [c(['2026-10-01'], 30)], papers: [{ id: 'p', name: 'Assurance', due: '2026-12-28', before: 30 }] }), D).map((r) => r.kind)).toEqual(['papiers', 'refaire'])
  })
  it('dettes : total dans chaque sens, remboursées exclues', () => {
    const x = (amount: number, mine: boolean, settledAt?: string) => ({ id: String(amount), who: 'Sam', amount, mine, date: D, settledAt })
    expect(debtTotals([x(18, false), x(12, true), x(5, false), x(99, false, D)])).toEqual({ toMe: 23, byMe: 12 })
  })
})

describe('courses', () => {
  let n = 0
  const id = () => `s${n++}`
  const s0: Shop = { shopping: [], usuals: {} }
  it('plusieurs d’un coup, sans doublon, décoche ce qui revient', () => {
    let s = shoppingOps.add(s0, 'lait, œufs ; 2 avocats\n', id)
    expect(s.shopping.map((x) => x.name)).toEqual(['Lait', 'Œufs', '2 avocats'])
    s = shoppingOps.toggle(s, s.shopping[2].id)
    s = shoppingOps.add(s, '3 avocats', id)
    expect(s.shopping[2]).toMatchObject({ name: '3 avocats', done: false })
    expect(bareName('6x yaourts')).toBe('Yaourts')
    expect(bareName('7up')).toBe('7up')
  })
  it('fin des courses : cochés retirés et retenus, le reste attend', () => {
    let s = shoppingOps.add({ ...s0, usuals: { Avocats: 2, Pain: 5 } }, 'lait, 2 avocats, sel', id)
    s = shoppingOps.toggle(shoppingOps.toggle(s, s.shopping[0].id), s.shopping[1].id)
    s = shoppingOps.finish(s)
    expect(s).toMatchObject({ shopping: [{ name: 'Sel' }], usuals: { Avocats: 3, Pain: 5, Lait: 1 } })
    expect(usualsLeft(s)).toEqual(['Pain', 'Avocats', 'Lait'])
    expect(usualsLeft(shoppingOps.add(s, '2 pain', id))).toEqual(['Avocats', 'Lait'])
    expect(shoppingOps.forget(s, 'Pain').usuals.Pain).toBeUndefined()
  })
})

describe('ce soir', () => {
  const ev = (title: string, start: string, end?: string) => ({ id: title, section: 'sorties' as const, title, start: iso(`${D}T${start}`), end: end && iso(`${D}T${end}`) })
  const day = (events: ReturnType<typeof ev>[], work?: string) => ({ ...buildAgenda({ events }).day(D), presence: work ? [{ id: 'w', kind: 'presence' as const, section: 'travail' as const, title: '', start: `${D}T09:00`, end: `${D}T${work}` }] : [] })
  const free = (events: ReturnType<typeof ev>[], now: string, work?: string) => { const f = freeTonight(D, day(events, work), new Date(`${D}T${now}`)); return [f.from.getHours(), f.minutes] }
  it('temps libre : fin du travail, événements, fin inconnue = 2 h, plus rien', () => {
    expect(free([], '14:00')).toEqual([18, 360])
    expect(free([], '14:00', '19:30')).toEqual([19, 270])
    expect(free([], '22:30')).toEqual([22, 90])
    expect(free([ev('Dîner', '19:30', '23:00')], '14:00')).toEqual([18, 90])
    expect(free([ev('Verre', '18:00')], '14:00')).toEqual([20, 240])
    expect(free([ev('Fête', '17:00', '23:59')], '20:00')[1]).toBeLessThan(2)
  })
  const data = { ...emptyData(), medias: [{ id: 's', kind: 'serie' as const, title: 'Severance', status: 'en-cours' as const, progress: 'S2E5' }, ...['f1', 'f2', 'f3'].map((id) => ({ id, kind: 'film' as const, title: id, status: 'a-voir' as const }))],
    places: [{ id: 'p', name: 'Chez Sam', kind: 'resto' as const, status: 'a-tester' as const, addedAt: D }] }
  it('idées : ce qui tient dans la soirée, match compris, pas de resto à 22 h', () => {
    const match = { id: 'm', kind: 'match' as const, section: 'foot' as const, title: 'PSG – OM', start: iso(`${D}T21:00`) }
    const at = (now: string) => eveningIdeas(data, [match], freeTonight(D, day([]), new Date(`${D}T${now}`))).map((i) => i.id)
    expect(at('18:00')).toEqual(['m', 's', 'f1', 'f2', 'f3', 'p'])
    expect(at('22:30')).toEqual(['s'])
    expect(at('23:50')).toEqual([])
  })
  it('tirage : une autre famille à chaque fois, tout finit par sortir', () => {
    const ideas = eveningIdeas(data, [], freeTonight(D, day([]), new Date(`${D}T18:00`)))
    const seen: string[] = []
    for (let i = 0; i < ideas.length; i++) seen.push(drawIdea(ideas, seen, () => 0)!.id)
    expect(new Set(seen).size).toBe(ideas.length)
    expect(drawIdea(ideas, seen, () => 0)!.id).not.toBe(seen.at(-1))
    expect(drawIdea([], [])).toBeUndefined()
    expect(drawIdea(ideas.slice(0, 1), [ideas[0].id])!.id).toBe(ideas[0].id)
    expect(drawOther([{ id: 'a' }, { id: 'b' }], ['a', 'b'], () => 0)!.id).toBe('a')
  })
})

describe('ce qu’on porte', () => {
  const log = { '2026-12-01': 'a', '2026-12-02': 'a+b', '2026-11-01': 'c' }
  it('prix par porté, délaissés, compliments', () => {
    const l = [{ id: 'a', price: 100, addedAt: '2026-01-01' }, { id: 'b', price: 20, addedAt: '2026-01-01' }, { id: 'c', addedAt: '2026-01-01' }, { id: 'd', price: 10, addedAt: '2026-12-20' }]
    expect(pricePerWear(l, log).map((x) => [x.item.id, x.days, x.each])).toEqual([['b', 1, 20], ['a', 2, 50]])
    expect(neglected(l, log, D).map((x) => [x.item.id, x.days, x.never])).toEqual([['c', 53, false]])
    expect(neglected(l, {}, D).map((x) => x.item.id)).toEqual(['a', 'b', 'c'])
    expect(complimentRank(log, { '2026-12-01': 1, '2026-12-02': 2, '2026-12-03': 5 })).toEqual([{ id: 'a', count: 3 }, { id: 'b', count: 2 }])
  })
  it('parfum : la température passe avant le calendrier', () => {
    const p = (name: string, seasons: string[]): Perfume => ({ id: name, name, brand: '', list: 'collection', notes: { top: '', heart: '', base: '' }, seasons, moments: [], addedAt: '' })
    const all = [p('Frais', ['Été']), p('Chaud', ['Hiver'])]
    expect(rankPerfumes(all, {}, D)[0].p.name).toBe('Chaud')
    expect(rankPerfumes(all, {}, D, { temp: 25 })[0]).toMatchObject({ p: { name: 'Frais' }, why: 'fait pour 25°, jamais porté' })
    expect([5, 14, 20, 28].map((t) => seasonsFor(t)[0])).toEqual(['Hiver', 'Automne', 'Printemps', 'Été'])
  })
})

describe('météo', () => {
  const raw = { current: { temperature_2m: 6.4, apparent_temperature: 3.1, weather_code: 3, is_day: 1 },
    hourly: { time: [14, 15, 18, 19].map((h) => `${D}T${h}:00`), temperature_2m: [6, 6, 5, 5], precipitation_probability: [80, 20, 70, 90], weather_code: [61, 3, 61, 80] },
    daily: { time: [D, '2026-12-25'], weather_code: [61, 0], temperature_2m_max: [7.2, 4], temperature_2m_min: [2, null], precipitation_probability_max: [90, 0] } }
  it('lecture, pluie à venir, champs absents', () => {
    const w = parseWeather(raw)!
    expect(w.now).toEqual({ temp: 6.4, feels: 3.1, code: 3, night: false })
    expect(w.days).toEqual([{ day: D, code: 61, min: 2, max: 7.2, rain: 90 }])
    expect([rainToday(w, D, 13), rainToday(w, D, 14), rainToday(w, D, 19), rainToday(w, '2026-12-25', 0)]).toEqual([{ at: 14, snow: false }, { at: 18, snow: false }, undefined, undefined])
    expect(rainToday({ ...w, now: { ...w.now, code: 61 } }, D, 13)).toBeUndefined()
    expect(parseWeather({ current: { temperature_2m: 5, weather_code: 0 } })).toMatchObject({ hours: [], days: [] })
    expect([parseWeather({}), parseWeather(null), parseWeather({ error: true })]).toEqual([null, null, null])
  })
  it('ciel et villes', () => {
    expect([sky(0).icon, sky(0, true).icon, sky(95).label, sky(73).label, sky(1).label]).toEqual(['☀️', '🌙', 'Orage', 'Neige', 'Belles éclaircies'])
    expect(parseCities({ results: [{ name: 'Lyon', latitude: 45.7, longitude: 4.8, admin1: 'Auvergne-Rhône-Alpes', admin2: 'Rhône', country: 'France' }, { name: 'X' }] })).toEqual([{ name: 'Lyon', lat: 45.7, lon: 4.8, detail: 'Rhône, Auvergne-Rhône-Alpes, France' }])
    expect(parseCities({})).toEqual([])
  })
  it('la radio annonce la pluie en premier', () => {
    expect(radioLine({ day: D, hour: 9, left: [], total: 0, tasks: { todo: 0, done: 0 }, work: 'repos', birthdays: [], tomorrow: 0, weather: { rain: { at: 18, snow: false }, max: 7 } })).toMatch(/Pluie annoncée vers 18 h/)
  })
})

describe('nouvelles données', () => {
  it('sauvegarde abîmée ou ancienne : rien ne plante', () => {
    const d = normalizeData({ version: 1, chores: [{ id: 'c', done: ['', '2026-12-01', 3], every: 'x' }], papers: [{ id: 'p', due: '' }], debts: [{ id: 'd', amount: 'x' }], gifts: [{ id: 'g', givenAt: 'x' }], places: [{ id: 'l', status: 'z' }], wears: [{ id: 'w' }], compliments: { [D]: 2, x: 1 }, usuals: { Lait: 'a' }, city: { name: 'Lyon' }, shopping: 'x' }, D)
    expect(d.chores[0]).toEqual({ id: 'c', name: '', every: undefined, done: ['2026-12-01'] })
    expect(d.papers[0]).toMatchObject({ due: D, before: 30 })
    expect([d.debts[0].amount, d.gifts[0].givenAt, d.places[0].status, d.wears[0].kind, d.compliments, d.usuals, d.city, d.shopping]).toEqual([0, undefined, 'a-tester', 'accessoire', { [D]: 2 }, {}, undefined, []])
    expect(normalizeData({ version: 1 })).toMatchObject({ places: [], wearLog: {}, usuals: {} })
  })
  it('recherche et annulation connaissent les nouvelles listes', () => {
    const d = { ...emptyData(), gifts: [{ id: 'g', who: 'Léa', idea: 'Écharpe', addedAt: D }], shopping: [{ id: 's', name: 'Échalotes' }] }
    expect(searchAll(d, [], 'ech').map((f) => f.section).sort()).toEqual(['courses', 'pense'])
    expect(undoOf(d, { ...d, gifts: [] })({ ...d, gifts: [] }).gifts).toEqual(d.gifts)
  })
})

describe('données d’une vieille sauvegarde', () => {
  it('un type inconnu est remplacé au lieu de faire planter la page', () => {
    const d = normalizeData({ version: 1, events: [], places: [{ id: 'a', name: 'X', kind: 'boite' }], wears: [{ id: 'b', name: 'Y', kind: 'cape' }] })
    expect([d.places[0].kind, d.wears[0].kind]).toEqual(['resto', 'accessoire'])
  })
  it('météo lue il y a plusieurs heures : celle de l’heure vient de la prévision, sinon rien', () => {
    const w = parseWeather({ current: { temperature_2m: 1, weather_code: 3 }, hourly: { time: ['2026-12-24T18:00'], temperature_2m: [9], precipitation_probability: [0], weather_code: [0] } })!
    const at = (h: number) => new Date(2026, 11, 24, h, 20)
    expect([weatherAt(w, at(17).getTime(), at(17)), weatherAt(w, at(12).getTime(), at(18))?.now, weatherAt(w, at(12).getTime(), at(20))]).toEqual([w, { temp: 9, code: 0, night: false }, undefined])
  })
  it('neige annoncée : pas appelée « pluie »', () => {
    const w = parseWeather({ current: { temperature_2m: 1, weather_code: 3 }, hourly: { time: ['2026-12-24T18:00'], temperature_2m: [0], precipitation_probability: [80], weather_code: [73] } })!
    expect(rainToday(w, '2026-12-24', 9)).toEqual({ at: 18, snow: true })
  })
})

describe('anniversaires des proches', () => {
  it('saisie au pavé numérique, année facultative, dates impossibles refusées', () => {
    expect(['0', '02', '020', '0201', '02011998', '2/', '02/', '02/01/'].map(birthMask)).toEqual(['0', '02', '02/0', '02/01', '02/01/1998', '02', '02', '02/01'])
    expect(parseBirth('02/01', D)).toEqual({ day: '2024-01-02' })
    expect(parseBirth('02/01/1998', D)).toEqual({ day: '1998-01-02', born: 1998 })
    expect(parseBirth('29/02', D)).toEqual({ day: '2024-02-29' })
    expect(['02', '02/0', '31/02', '00/01', '01/13', '29/02/1999', '02/01/19', '02/01/1850', '02/01/2030'].map((t) => parseBirth(t, D))).toEqual(Array(9).fill(undefined))
  })
  it('âge fêté seulement si l’année est connue ; né un 29 février : fêté le 28', () => {
    const l = birthdays([birthdayEvent('a', 'Léa', { day: '1998-01-02', born: 1998 }), birthdayEvent('b', 'Sam', { day: '2024-02-29' })], D)
    expect(l.map((b) => [b.who, b.day, b.age])).toEqual([['Léa', '2027-01-02', 29], ['Sam', '2027-02-28', undefined]])
    expect(reminders({ ...emptyData(), events: [birthdayEvent('a', 'Léa', { day: '1998-01-02', born: 1998 })] }, D)[0].detail).toMatch(/^29 ans · /)
  })
  it('modifier : date et prénom changent, la note, l’heure et un titre écrit à la main restent', () => {
    const e = { ...birthdayEvent('a', 'Léa', { day: '2024-01-02' }), title: 'Anniv de Léa', note: 'aime le thé', skip: ['2025-01-02'] }
    const x = editBirthday(e, 'Léa', { day: '1998-03-05', born: 1998 })
    expect([x.title, x.note, birthText(x), x.skip, x.repeat, x.allDay]).toEqual(['Anniv de Léa', 'aime le thé', '05/03/1998', undefined, 'an', true])
    expect(birthText(editBirthday(x, 'Lou', { day: '2024-03-06' }))).toBe('06/03')
    expect(editBirthday(x, 'Lou', { day: '2024-03-06' }).title).toBe('🎂 Anniversaire Lou')
    expect(normalizeData({ version: 1, events: [x] }).events[0].born).toBe(1998)
  })
})
