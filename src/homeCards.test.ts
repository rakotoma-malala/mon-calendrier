import { describe, expect, it } from 'vitest'
import { emptyData } from './data'
import { cardOrder, homeCards, type HomeState } from './homeCards'
import type { AppData, SportEvent, Ticket } from './types'

const match: SportEvent = { id: 'm', section: 'foot', title: 'PSG – Lens', start: new Date('2027-02-07T21:00').toISOString(), competition: 'Ligue 1' }
const ticket = (p: Partial<Ticket> = {}): Ticket => ({ id: 't', kind: 'match', name: 'PSG – Lens', day: '2027-02-07', time: '21:00', ...p })
const at = (time: string, p: Partial<AppData> = {}, s: Partial<HomeState> = {}) => {
  const c = homeCards({ data: { ...emptyData(), ...p }, sports: [match], now: new Date(time), asked: 0, backup: { last: '2027-02-05' }, ...s })
  // Le mot du soir a son test à part
  const ids = (l: typeof c.top) => l.map((x) => (x.id === 'billet' ? x.ticket.id : x.id)).filter((x) => x !== 'mot').join(' ')
  return `${ids(c.top)} | ${ids([...c.wide, ...c.below])}`
}

describe('accueil : en haut', () => {
  it('un jour calme : rien', () => { expect(at('2027-02-02T10:00')).toBe(' | ') })
  it('billet du jour, puis direct une fois le match commencé', () => {
    const p = { tickets: [ticket()], predictions: [{ id: 'm', kind: 'psg' as const, title: '', start: match.start, score: [2, 0] as [number, number] }] }
    expect(at('2027-02-07T10:00', p)).toBe('t | ')
    expect(at('2027-02-07T21:10', p)).toBe('direct | t semaine')
  })
  it('un train dans moins de 3 h passe avant le direct', () => {
    const p = { tickets: [ticket({ id: 'train', kind: 'train', time: '23:00' })] }
    expect(at('2027-02-07T21:10', p)).toBe('train | direct semaine')
    expect(at('2027-02-07T21:10', { tickets: [ticket({ id: 'train', kind: 'train', day: '2027-02-08', time: '08:00' })] })).toBe('direct | train semaine')
  })
  it('jamais plus d’une grande carte, plus les demandes de RDV', () => {
    const p: Partial<AppData> = {
      tickets: [ticket({ id: 'a' }), ticket({ id: 'b', time: '22:00' })], events: [{ id: 'e', section: 'sorties', title: 'Lyon', start: new Date('2027-02-20T10:00').toISOString(), countdown: true }],
      trophies: { flacon: { at: '2027-02-06' } }, papers: [{ id: 'p', name: 'Passeport', due: '2027-02-10', before: 30 }],
      polls: [{ id: 's', title: 'Resto', createdAt: '2027-02-01', slots: [{ start: new Date('2027-02-12T19:00').toISOString(), end: new Date('2027-02-12T22:00').toISOString() }] }],
    }
    expect(at('2027-02-07T18:00', p, { asked: 2, backup: {} })).toBe('a demandes | b prono semaine sondage rappels rebours trophees sauvegarde')
  })
})

describe('accueil : le reste', () => {
  it('prono : à donner 36 h avant, puis le verdict pendant 36 h', () => {
    const given = { id: 'm', kind: 'psg' as const, title: '', start: match.start, score: [2, 0] as [number, number] }
    expect([at('2027-02-05T21:00'), at('2027-02-06T10:00'), at('2027-02-06T10:00', { predictions: [given] })]).toEqual([' | ', ' | prono', ' | '])
    const won = { predictions: [{ ...given, result: { score: [2, 0] as [number, number] } }] }, over = { sports: [{ ...match, result: '2–0' }] }
    expect([at('2027-02-08T12:00', won, over), at('2027-02-09T12:00', won, over)]).toEqual([' | prono', ' | '])
  })
  it('bilan de l’année : fin décembre et début janvier, tant qu’il n’est pas regardé', () => {
    const none = { sports: [] }
    expect([at('2026-12-22T10:00', {}, none), at('2027-01-05T10:00', { yearSeen: 2026 }, none), at('2027-01-12T10:00', {}, none)]).toEqual([' | bilan', ' | ', ' | '])
  })
  it('sauvegarde : seulement s’il y a quelque chose à perdre, et pas si repoussée', () => {
    const p = { tasks: [{ id: 'x', text: 'a', date: '2027-02-01', done: false }] }
    expect([at('2027-02-02T10:00', {}, { backup: {} }), at('2027-02-02T10:00', p, { backup: {} }), at('2027-02-02T10:00', p, { backup: { snoozed: '2027-02-04' } })]).toEqual([' | ', ' | sauvegarde', ' | '])
  })
  it('compte à rebours : passé, il disparaît', () => {
    const e = { id: 'e', section: 'sorties' as const, title: 'Lyon', start: new Date('2027-02-03T10:00').toISOString(), countdown: true }
    expect([at('2027-02-03T23:00', { events: [e] }), at('2027-02-04T10:00', { events: [e] })]).toEqual([' | rebours', ' | '])
  })
  it('une ligne par compte à rebours, le plus proche d’abord', () => {
    const e = (id: string, day: string) => ({ id, section: 'sorties' as const, title: id, start: new Date(`${day}T10:00`).toISOString(), countdown: true })
    const c = homeCards({ data: { ...emptyData(), events: [e('ski', '2027-02-20'), e('lyon', '2027-02-05')] }, sports: [], now: new Date('2027-02-03T12:00'), asked: 0, backup: {} })
    expect(c.below.flatMap((x) => (x.id === 'rebours' ? [[x.event.id, x.left]] : []))).toEqual([['lyon', 2], ['ski', 17]])
  })
  it('courses : seulement ce qui reste à prendre', () => {
    const list = (done: boolean) => [{ id: 'a', name: 'Lait', done: true }, { id: 'b', name: 'Pain', done }]
    expect([at('2027-02-03T12:00', { shopping: list(false) }), at('2027-02-03T12:00', { shopping: list(true) })]).toEqual([' | courses', ' | '])
  })
})

describe('accueil personnalisé', () => {
  const busy: Partial<AppData> = { tickets: [ticket()], trophies: { flacon: { at: '2027-02-06' } }, papers: [{ id: 'p', name: 'Passeport', due: '2027-02-10', before: 30 }] }
  const layout = (hide: string[], order: string[] = []) => ({ ...busy, layout: { hide, order, sections: [] } })
  it('masquer, y compris en haut ; les demandes de RDV restent', () => {
    expect(at('2027-02-07T10:00', busy, { asked: 1 })).toBe('t demandes | prono rappels trophees')
    expect(at('2027-02-07T10:00', layout(['billet', 'trophees', 'demandes']), { asked: 1 })).toBe('demandes | prono rappels')
    expect(at('2027-02-07T21:10', layout(['direct', 'billet', 'trophees', 'rappels', 'semaine']))).toBe(' | ')
  })
  it('mot du jour : le soir, tant qu’il n’est pas écrit ; le champ « une phrase » se masque', () => {
    const cards = (time: string, p: Partial<AppData> = {}) => homeCards({ data: { ...emptyData(), ...p }, sports: [], now: new Date(time), asked: 0, backup: {} })
    const mot = (time: string, p?: Partial<AppData>) => cards(time, p).below.some((c) => c.id === 'mot')
    expect([mot('2027-02-02T18:00'), mot('2027-02-02T21:00'), mot('2027-02-03T01:00'), mot('2027-02-03T09:00')]).toEqual([false, true, true, false])
    expect([mot('2027-02-02T21:00', { diary: { '2027-02-02': 'Raclette' } }), mot('2027-02-02T21:00', layout(['mot']))]).toEqual([false, false])
    expect([cards('2027-02-02T10:00').phrase, cards('2027-02-02T10:00', layout(['phrase'])).phrase]).toEqual([true, false])
  })
  it('un GP de F1 aussi se suit en direct', () => {
    const gp: SportEvent = { id: 'gp', section: 'moto', tag: 'F1', title: 'GP de Bahreïn', start: new Date('2027-02-07T20:30').toISOString(), competition: 'F1' }
    const c = homeCards({ data: emptyData(), sports: [match, gp], now: new Date('2027-02-07T21:10'), asked: 0, backup: {} })
    expect([...c.top, ...c.wide].flatMap((x) => (x.id === 'direct' ? [x.event.id] : []))).toEqual(['m', 'gp'])
  })
  it('ordre choisi ; une carte ajoutée par une mise à jour garde sa place, un nom inconnu est ignoré', () => {
    expect(at('2027-02-07T10:00', layout([], ['rappels', 'trophees']))).toBe('t | prono rappels trophees')
    expect(cardOrder(['x', 'souvenir', 'souvenir', 'tenue'])).toEqual(['souvenir', 'tenue', ...cardOrder().slice(1, -1)])
    expect(new Set(cardOrder(['bilan'])).size).toBe(cardOrder().length)
  })
  it('tenue proposée : le matin, tant que rien n’est noté, avec au moins deux pièces', () => {
    const wears = [{ id: 'h', name: 'Hoodie', kind: 'haut' as const, addedAt: '2027-01-01' }, { id: 'b', name: 'Jean', kind: 'bas' as const, addedAt: '2027-01-01' }]
    expect(['04:59', '07:00', '13:00'].map((h) => at(`2027-02-02T${h}`, { wears }))).toEqual([' | ', ' | tenue', ' | '])
    expect([at('2027-02-02T08:00', { wears, wearLog: { '2027-02-02': 'h' } }), at('2027-02-02T08:00', { wears: wears.slice(1) })]).toEqual([' | ', ' | '])
  })
})
