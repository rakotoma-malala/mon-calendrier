import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addMissing, parseEspnSchedule, parsePopups, playedMaps } from './fetch-sports.mjs'
import { bracket, mapEvents, roundLabel } from './fetch-stats.mjs'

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
