// Week-end de course (séances, agenda) et affiches de l'année à partager
import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { raceNote } from './fun'
import { calEntry } from './ics'
import { opening } from './opening'
import { liveEvents, specialDay } from './special'
import { sessionItems, weekend } from './weekend'
import { inFirstPerson, recapRows, type Poster } from './yearPoster'
import type { SportEvent } from './types'

const at = (s: string) => new Date(s).toISOString()
const gp: SportEvent = {
  id: 'f1-2027-1', section: 'moto', title: 'GP de Bahreïn', start: at('2027-03-14T16:00'), competition: 'F1', tag: 'F1',
  sessions: [{ k: 'essais1', start: at('2027-03-12T12:30') }, { k: 'qualifsSprint', start: at('2027-03-12T16:30') }, { k: 'sprint', start: at('2027-03-13T13:00') }, { k: 'qualifs', start: at('2027-03-13T17:00') }],
}
const later: SportEvent = { id: 'motogp-1', section: 'moto', title: 'GP du Qatar', start: at('2027-03-14T13:00'), competition: 'MotoGP', tag: 'MotoGP', noTime: true }

describe('week-end de course', () => {
  it('agenda : qualifs et sprint ont leur ligne, pas les essais libres', () => {
    const a = buildAgenda({ sports: [gp] })
    expect(a.items.map((i) => [i.id, i.title, i.of])).toEqual([
      ['f1-2027-1|qualifsSprint', 'Qualifs du sprint · GP de Bahreïn', 'f1-2027-1'], ['f1-2027-1|sprint', 'Sprint · GP de Bahreïn', 'f1-2027-1'],
      ['f1-2027-1|qualifs', 'Qualifs · GP de Bahreïn', 'f1-2027-1'], ['f1-2027-1', 'GP de Bahreïn', undefined],
    ])
    expect(a.day('2027-03-13').events).toHaveLength(2)
  })
  it('une ligne de qualifs ne rend jamais occupé, ne compte pas comme une course à suivre en direct, et s’ouvre comme un match', () => {
    const q = sessionItems(gp)[2]
    expect(q.dispo).toBeUndefined()
    expect(liveEvents([gp], new Date('2027-03-13T17:30'))).toEqual([])
    expect(opening(q, new Date('2027-03-13T10:00'))).toEqual({ to: 'match', id: 'f1-2027-1|qualifs' })
  })
  it('« F1 » n’est pas écrit deux fois ; heure inconnue : le jour, sans fausse heure', () => {
    const items = buildAgenda({ sports: [gp, later, { ...later, id: 'motogp-2', noTime: undefined, competition: 'MotoGP · terminé' }] }).items
    const of = (id: string) => items.find((i) => i.id === id)!
    expect([of('f1-2027-1').detail, of('motogp-1').detail, of('motogp-2').detail]).toEqual(['F1', 'MotoGP · heure pas encore publiée', 'MotoGP · terminé'])
    expect([of('motogp-1').allDay, of('f1-2027-1').allDay]).toEqual([true, undefined])
    expect(specialDay('2027-03-14', [later])).toEqual({ kind: 'gp', title: 'GP du Qatar' })
    expect(raceNote([later], '2027-03-14', 'Mololo')).toMatch(/^🏎️ MotoGP ce jour-là :/)
    expect(raceNote([gp], '2027-03-14', 'Mololo')).toMatch(/^🏎️ F1 à 16:00 :/)
  })
  it('programme : jour par jour, avec ce qui est fini, en cours et à suivre', () => {
    const days = weekend(gp, new Date('2027-03-13T13:20'))
    expect(days.map((d) => [d.day, d.rows.map((r) => `${r.label} ${r.state}`)])).toEqual([
      ['2027-03-12', ['Essais libres 1 fini', 'Qualifs du sprint fini']], ['2027-03-13', ['Sprint direct', 'Qualifs prochain']], ['2027-03-14', ['Course avenir']],
    ])
    expect(weekend(gp, new Date('2026-12-25T10:00')).flatMap((d) => d.rows.map((r) => r.state))).toEqual(Array(5).fill('avenir')) // trop loin pour « À suivre »
    expect(weekend(later, new Date('2027-03-13T10:00'))).toEqual([])
  })
  it('dans le Calendrier de l’iPhone : les qualifs durent 1 h, la course 2 h', () => {
    const items = buildAgenda({ sports: [gp] }).items, long = (id: string) => { const e = calEntry(id, items, { events: [], tickets: [] })!; return (new Date(e.end!).getTime() - new Date(e.start).getTime()) / 3600e3 }
    expect([long('f1-2027-1|qualifs'), long('f1-2027-1')]).toEqual([1, 2])
  })
})

describe('affiches de l’année', () => {
  const p = (x: Partial<Poster>): Poster => ({ k: 'x', c: '#000000', emoji: '🌸', title: '', big: '', text: '', ...x })
  it('à la première personne, sans toucher à ce que tu as écrit', () => {
    expect(['Ton parfum de 2026', 'Ta paire la plus portée', 'Tes pronos', 'Sur ton écran', 'Le PSG en 2026', 'Ton année en mots', 'Au travail', 'Nouveaux lieux testés'].map((title) => inFirstPerson(p({ title })).title))
      .toEqual(['Mon parfum de 2026', 'Ma paire la plus portée', 'Mes pronos', 'Sur mon écran', 'Le PSG en 2026', 'Mon année en mots', 'Au travail', 'Nouveaux lieux testés'])
    expect(inFirstPerson(p({ text: 'Et 3 séries. Ton préféré : Ton absence 5/5.' })).text).toBe('Et 3 séries. Mon préféré : Ton absence 5/5.')
    expect(inFirstPerson(p({ text: ' Ton préféré : F1.' })).text).toBe(' Mon préféré : F1.')
    expect(inFirstPerson(p({ text: 'Événements perso, dont 2 RDV pris depuis ton lien.' })).text).toBe('Événements perso, dont 2 RDV pris depuis mon lien.')
    expect(inFirstPerson(p({ big: 'Ton film', text: '3 juin : « Ton rire »' }))).toMatchObject({ big: 'Ton film', text: '3 juin : « Ton rire »' })
  })
  it('l’image de toute l’année laisse de côté le budget, le travail et le journal', () => {
    expect(recapRows([p({ k: 'parfum' }), p({ k: 'budget', own: true }), p({ k: 'mots', own: true }), p({ k: 'psg' })]).map((x) => x.k)).toEqual(['parfum', 'psg'])
  })
})
