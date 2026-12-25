import { expect, it } from 'vitest'
import { buildAgenda, type ItemKind } from './agenda'
import { emptyData } from './data'
import { opening, type Touched } from './opening'
import { searchAll } from './search'
import type { SectionId } from './types'

const now = new Date('2027-01-08T12:00')
const what = (kind: ItemKind | undefined, section: SectionId, more: Partial<Touched> = {}) => { const o = opening({ id: 'x', section, kind, ...more }, now); return o ? Object.values(o).filter(Boolean).join(' ') : undefined }

it('une fiche pour ce qui se modifie', () => {
  expect((['perso', 'tache', 'reunion', 'papier', 'billet'] as const).map((k) => what(k, 'sorties'))).toEqual(Array(5).fill('fiche x'))
})
it('un match à venir : sa feuille ; commencé ou fini : sa section', () => {
  expect([what('match', 'foot', { start: '2027-01-08T21:00' }), what('match', 'foot', { start: '2027-01-08T11:00' })]).toEqual(['match x', 'section foot'])
  expect(what('match', 'foot', { start: '2027-01-08T11:00', veiled: true })).toBe('match x') // sans spoil : c'est là qu'on demande à voir
})
it('le reste : sa section, au bon onglet ; la journée de travail n’ouvre rien', () => {
  expect([what('episode', 'medias'), what('cine', 'medias'), what('budget', 'budget'), what(undefined, 'pense', { sub: 'cadeaux' }), what('presence', 'travail')])
    .toEqual(['section medias', 'section medias cine', 'section budget', 'section pense cadeaux', undefined])
})
it('la recherche et l’agenda disent la même chose du même élément', () => {
  const start = '2027-01-09T21:00', D = '2027-01-09'
  const d = { ...emptyData(), events: [{ id: 'e', section: 'sorties' as const, title: 'Lens resto', start }], tasks: [{ id: 'k', text: 'Lens mail', date: D, done: false }], papers: [{ id: 'p', name: 'Lens carte', due: D, before: 30 }], tickets: [{ id: 't', kind: 'autre' as const, name: 'Lens expo', day: D }] }
  const sports = [{ id: 'm', section: 'foot' as const, title: 'PSG – Lens', start, competition: 'Ligue 1' }]
  const found = searchAll(d, sports, 'lens', now).map((f) => opening({ ...f, start: f.date }, now))
  const agenda = [...buildAgenda({ events: d.events, tasks: d.tasks, tickets: d.tickets, sports }).items, { id: 'paper-p', kind: 'papier' as const, section: 'pense' as const, start }].map((i) => opening(i, now))
  const sort = (l: unknown[]) => l.map((x) => JSON.stringify(x)).sort()
  expect(sort(found)).toEqual(sort(agenda))
})
