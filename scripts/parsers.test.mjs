import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addMissing, parseEspnSchedule, parseF1, parsePopups, playedMaps } from './fetch-sports.mjs'
import { bracket, mapEvents, roundLabel } from './fetch-stats.mjs'
import { psgYears } from './lib/espnPsg.mjs'
import { parseSchedule, parseTitles } from './fetch-episodes.mjs'
import { buildCatalog } from './fetch-medias.mjs'
import { collect, headOf } from './lib/wikidata.mjs'
import { showOf } from '../src/episodes.ts'

const fixture = (f) => readFileSync(new URL(`./__fixtures__/${f}`, import.meta.url), 'utf8')

describe('Liquipedia : détail des maps', () => {
  const pops = parsePopups(fixture('liquipedia-popups.html'))

  it('Valorant : score de chaque map (total, pas les mi-temps), prolongation comprise', () => {
    expect(pops[1784559600]).toEqual({
      teams: ['Gentle Mates GC', 'G2 Gozen'],
      score: [2, 1],
      maps: [['Breeze', 13, 7], ['Ascent', 9, 13], ['Lotus', 14, 12]],
    })
  })

  it('COD : points par map, map non jouée (barrée) ignorée, équipe suivie à droite', () => {
    const p = pops[1764874800]
    expect(p.teams).toEqual(['Huntsmen', 'Paris Gentle Mates'])
    expect(p.score).toEqual([1, 3])
    expect(p.maps).toEqual([['Rooftops', 159, 250], ['Rooftops', 6, 5], ['Munition', 118, 300], ['Lotus', 195, 250]])
  })
})

describe('Liquipedia : maps jouées seulement', () => {
  it('coupe les stats des joueurs (Valorant) au nombre de maps du score', () => {
    const maps = [['Haven', 13, 5], ['Abyss', 5, 13], ['Sunset', 12, 14], ['Split', 13, 8], ['Ascent', 8, 13], ['wens', 5, 17], ['Nami', 2, 16]]
    expect(playedMaps(maps, [2, 3]).map((m) => m[0])).toEqual(['Haven', 'Abyss', 'Sunset', 'Split', 'Ascent'])
    expect(playedMaps(maps.slice(0, 2), null)).toHaveLength(2)
  })
})

describe('PSG : complément ESPN', () => {
  const espn = parseEspnSchedule([{ id: '401931554', date: '2026-12-16T16:00Z', league: { name: 'FIFA Intercontinental Cup' },
    competitions: [{ competitors: [{ homeAway: 'home', team: { displayName: 'Paris Saint-Germain' } }, { homeAway: 'away', team: { displayName: 'Mamelodi Sundowns' } }], status: { type: { completed: false } } }] }])
  it('lit le match', () => {
    expect(espn[0]).toMatchObject({ id: 'espn-psg-401931554', title: 'PSG – Mamelodi Sundowns', start: '2026-12-16T16:00:00.000Z', competition: 'FIFA Intercontinental Cup' })
  })
  it('n’ajoute que les matchs absents', () => {
    const fx = [{ id: 'fx-1', section: 'foot', title: 'PSG – Lens', start: '2027-01-03T19:45:00Z', competition: 'L1' }]
    expect(addMissing(fx, espn).map((e) => e.id)).toEqual(['fx-1', 'espn-psg-401931554'])
    expect(addMissing([{ ...fx[0], start: '2026-12-16T16:00:00Z' }], espn)).toHaveLength(1)
  })
})

describe('ESPN : arbre de la Ligue des champions (vraies données, 8es 2026)', () => {
  const rounds = bracket(mapEvents(JSON.parse(fixture('espn-ldc-8es-2026-03.json')).events), roundLabel)

  it('regroupe les matchs aller/retour en 8 affiches', () => {
    expect(rounds.map((r) => r.name)).toEqual(['8es de finale'])
    expect(rounds[0].ties).toHaveLength(8)
    for (const t of rounds[0].ties) expect(t.legs).toBe(2)
  })

  it('score cumulé cohérent et qualifié = une des deux équipes', () => {
    for (const t of rounds[0].ties) {
      expect(t.sa).toBeTypeOf('number')
      expect([t.a, t.b]).toContain(t.winner)
      if (!t.pens && t.sa !== t.sb) expect(t.winner).toBe(t.sa > t.sb ? t.a : t.b)
    }
  })
})

describe('Liquipedia : page d’équipe', () => {
  it('le résultat est le score du match, pas l’heure', async () => {
    const { parseLiquipedia } = await import('./fetch-sports.mjs')
    const html = `<table><tr class="table2__row--body"><td><span class="timer-object timer-object-datetime-only" data-timestamp="1764874800">December 4, 2026 - 11:00 <abbr>CET</abbr></span></td>
      <td><a href="/callofduty/Call_of_Duty_League/Season_8/Stage_1/Minor_1#Group_A" title="Call of Duty League/Season 8/Stage 1/Minor 1">Minor 1</a></td>
      <td><a href="/callofduty/Paris_Gentle_Mates" title="Paris Gentle Mates">PAR</a></td><td>3 : 1</td><td><a href="/callofduty/Huntsmen" title="Huntsmen">Huntsmen</a></td></tr></table>`
    const [m] = parseLiquipedia(html, { wiki: 'callofduty', tag: 'COD', team: /gentle ?mates/i, name: 'Paris Gentle Mates' })
    expect(m.title).toBe('Paris Gentle Mates – Huntsmen')
    expect(m.result).toBe('3–1')
    expect(m._tour).toBe('Call_of_Duty_League/Season_8/Stage_1/Minor_1')
  })
})

describe('exécuteur de Sources', async () => {
  const { runSources, keepByPrefix } = await import('./lib/sources.mjs')
  const prev = [{ id: 'f1-1' }, { id: 'lq-a' }, { id: 'lq-b' }]

  it('une source qui échoue garde ses anciens événements, les autres sont remplacées', async () => {
    const out = await runSources([
      { name: 'f1', prefixes: ['f1-'], read: async () => [{ id: 'f1-2' }] },
      { name: 'liquipedia', prefixes: ['lq-'], read: async () => { throw new Error('429') } },
    ], keepByPrefix(prev))
    expect(out).toEqual({ f1: [{ id: 'f1-2' }], liquipedia: [{ id: 'lq-a' }, { id: 'lq-b' }] })
  })

  it('un id hors des préfixes déclarés compte comme un échec (sinon ses anciens événements seraient perdus)', async () => {
    const out = await runSources([{ name: 'f1', prefixes: ['f1-'], read: async () => [{ id: 'formula-3' }] }], keepByPrefix(prev))
    expect(out.f1).toEqual([{ id: 'f1-1' }])
  })

  it('une source « seulement le matin » garde ses anciens événements hors du déploiement planifié, sans être lue', async () => {
    let lu = 0
    const src = [{ name: 'liquipedia', prefixes: ['lq-'], morningOnly: true, read: async () => { lu++; return [{ id: 'lq-z' }] } }]
    expect(await runSources(src, keepByPrefix(prev), 'push')).toEqual({ liquipedia: [{ id: 'lq-a' }, { id: 'lq-b' }] })
    expect(lu).toBe(0)
    expect(await runSources(src, keepByPrefix(prev), 'schedule')).toEqual({ liquipedia: [{ id: 'lq-z' }] })
  })

  it('les vraies Sources déclarent chacune leurs préfixes', async () => {
    const { SOURCES } = await import('./fetch-sports.mjs')
    for (const s of SOURCES) expect(s.prefixes?.length, s.name).toBeGreaterThan(0)
  })
})

describe('calendrier ESPN du PSG partagé', async () => {
  const { psgGames } = await import('./lib/espnPsg.mjs')
  const ev = (completed) => [{ id: '9', date: '2026-12-17T16:00Z', league: { name: 'Coupe Intercontinentale' }, competitions: [{ status: { type: { completed } }, competitors: [
    { homeAway: 'home', team: { id: '160', displayName: 'Paris Saint-Germain', shortDisplayName: 'PSG' }, score: { value: 2, displayValue: '2' } },
    { homeAway: 'away', team: { id: '1', displayName: 'Flamengo', shortDisplayName: 'Flamengo' }, score: { value: 1, displayValue: '1' } },
  ] }] }]
  it('match terminé : scores côté PSG et domicile/extérieur', () => {
    expect(psgGames(ev(true))[0]).toMatchObject({ id: '9', opp: 'Flamengo', atHome: true, gf: 2, ga: 1, homeScore: 2, awayScore: 1, done: true })
  })
  it('match à venir : pas de score', () => {
    expect(psgGames(ev(false))[0]).toMatchObject({ done: false, gf: undefined, homeScore: undefined })
  })
})

describe('sorties ciné marquées par la source', async () => {
  const { parseAllocine } = await import('./fetch-sports.mjs')
  const { CINEMA_TAG } = await import('../src/types.ts')
  it('chaque sortie porte l\'étiquette ciné lue par l\'agenda', () => {
    const out = parseAllocine('<a class="meta-title-link" href="#">Avatar</a>', '2026-12-16')
    expect(out[0].tag).toBe(CINEMA_TAG)
  })
})

describe('F1 : podium', () => {
  const race = (n, who) => ({ round: n, Results: [{ Driver: { givenName: who[0], familyName: who.slice(1) } }] })
  const places = [[race('1', 'AUn'), race('2', 'ADeux')], [race('1', 'BUn')], [race('1', 'CUn')]].map((Races) => ({ RaceTable: { Races } }))
  const cal = { RaceTable: { Races: ['1', '2', '3'].map((round) => ({ season: '2026', round, raceName: `X${round} Grand Prix`, date: '2026-03-01' })) } }
  it('complet, ou absent ; le vainqueur suffit au calendrier', () => {
    const l = parseF1(cal, places)
    expect(l.map((x) => [x.result, x.podium])).toEqual([['P1 Un', ['A Un', 'B Un', 'C Un']], ['P1 Deux', undefined], [undefined, undefined]])
    expect(parseF1(cal, [places[0], undefined, undefined])[0]).toMatchObject({ result: 'P1 Un', podium: undefined })
  })
})

describe('PSG : bilan par année', () => {
  it('matchs officiels terminés, sans doublon, années complètes seulement', () => {
    const g = (id, date, gf, ga, x = {}) => ({ id, date, gf, ga, done: true, comp: 'Ligue 1', ...x })
    expect(psgYears([g('1', '2026-01-10', 2, 0), g('1', '2026-01-10', 2, 0), g('2', '2026-08-10', 1, 1), g('3', '2026-07-10', 5, 0, { comp: 'Club Friendly' }), g('4', '2025-12-10', 3, 0), g('5', '2026-12-30', undefined, undefined, { done: false })], 2026))
      .toEqual({ 2026: { v: 1, n: 1, d: 0, gf: 3, ga: 1 } })
  })
})

describe('Prochains épisodes (TVmaze + Wikidata)', () => {
  const v = (value) => ({ value })
  const row = (item, l, fr, en, d, m) => ({ item: v(item), l: v(String(l)), ...(fr && { fr: v(fr) }), ...(en && { en: v(en) }), ...(d && { d: v(`${d}-05-02T00:00:00Z`) }), ...(m && { m: v(m) }) })
  const rows = [
    row('Q1', 90, 'La Casa de papel', 'Money Heist', 2019, '1'), row('Q1', 90, 'La Casa de papel', 'Money Heist', 2017, '1'), row('Q9', 6, undefined, 'Doublon', 2020, '1'),
    row('Q2', 95, 'Severance', 'Severance', 2022, '2'), row('Q3', 9, undefined, undefined, undefined, '3'),
  ]
  const titles = parseTitles(rows)
  const ep = (id, season, number, airstamp, show) => ({ season, number, airstamp, _embedded: { show: { id, name: `TVmaze ${id}`, premiered: '2019-05-01', weight: 50, ...show } } })

  it('titres : la fiche la plus connue, la première année, original seulement s’il diffère, rien sans titre', () => {
    expect([...titles].map(([id, it]) => [id, headOf(it), it.links])).toEqual([[1, ['La Casa de papel', 'Money Heist', 2017], 90], [2, ['Severance', '', 2022], 95]])
  })
  it('catalogue : les plus connus d’abord, sans doublon ni fiche sans titre', () => {
    const it2 = (fr, year, links) => ({ fr, en: fr, year, links })
    expect(buildCatalog({ films: [it2('Dune', 2021, 80), it2('dune', 2021, 12), it2('Dune', 1984, 40), { links: 99 }], series: [it2('Dune', 2021, 50)] }))
      .toEqual([['Dune', '', 2021, 'f', 80], ['Dune', '', 2021, 's', 50], ['Dune', '', 1984, 'f', 40]])
  })
  it('contrat : une série ajoutée depuis le catalogue retrouve ses épisodes sur le téléphone', () => {
    const shows = parseSchedule([ep(1, 6, 1, '2027-01-08T12:00:00+00:00'), ep(2, 3, 4, '2027-01-08T12:00:00+00:00')], titles, new Date('2026-12-25T06:00:00Z'))
    for (const [title, , year] of buildCatalog({ series: [...collect(rows).values()] }).filter((r) => r[0] !== 'Doublon')) expect(showOf({ title, year }, shows)?.[0]).toBe(title)
  })
  it('jour de Paris, dans l’ordre, sans doublon ; sans fiche Wikidata : après, au nom de TVmaze ; épisodes spéciaux, passé et trop loin ignorés', () => {
    const list = [
      ep(1, 6, 2, '2027-01-08T12:00:00+00:00'), ep(1, 6, 1, '2027-01-08T12:00:00+00:00'), ep(1, 6, 1, '2027-01-08T12:00:00+00:00'),
      ep(2, 3, 4, '2027-01-04T02:00:00+00:00'), ep(2, 3, 5, '2027-01-10T20:00:00-05:00'), ep(2, 3, null, '2027-01-05T12:00:00+00:00'),
      ep(2, 3, 1, '2026-12-01T12:00:00+00:00'), ep(2, 4, 1, '2027-12-01T12:00:00+00:00'), ep(2, 5, 1, null), {},
      ep(98, 1, 1, '2027-01-08T12:00:00+00:00', { premiered: null }), ep(99, 1, 1, '2027-01-08T12:00:00+00:00', { weight: 90 }),
    ]
    expect(parseSchedule(list, titles, new Date('2026-12-25T06:00:00Z'))).toEqual([
      ['Severance', '', 2022, [['2027-01-04', 3, 4], ['2027-01-11', 3, 5]]],
      ['La Casa de papel', 'Money Heist', 2017, [['2027-01-08', 6, 1], ['2027-01-08', 6, 2]]],
      ['TVmaze 99', '', 2019, [['2027-01-08', 1, 1]]], ['TVmaze 98', '', 0, [['2027-01-08', 1, 1]]],
    ])
  })
})
