import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { emptyData } from './data'
import { plain, shownSections, SECTIONS } from './sections'
import { tileOf } from './tiles'
import type { AppData, SectionId } from './types'

const now = new Date('2027-01-08T12:00'), D = '2027-01-08'
const agenda = buildAgenda({ sports: [
  { id: 'a', section: 'foot', title: 'PSG – Lens', start: '2027-01-08T10:00', competition: 'L1' }, { id: 'b', section: 'foot', title: 'PSG – Lyon', start: '2027-01-08T21:00', competition: 'L1' },
  { id: 'c', section: 'esport', title: 'KC – M8', start: '2027-01-15T18:00', competition: 'LFL' },
] })
const tile = (id: SectionId, d: Partial<AppData> = {}) => tileOf(id, { data: { ...emptyData(), ...d }, agenda, now })
const wear = (id: string, name: string) => ({ id, name, kind: 'haut' as const, addedAt: D })

describe('tuiles des sections', () => {
  it('l’emoji de devant n’est pas montré, le reste du nom ne bouge pas', () => { expect(['🛒 Courses', '🍽️ Restaurants', '🧑‍💻 Freelance', 'Resto 🍝', '2 cafés', undefined].map((x) => plain(x))).toEqual(['Courses', 'Restaurants', 'Freelance', 'Resto 🍝', '2 cafés', '']) })
  it('sans données, chaque section dit quelque chose', () => {
    expect(SECTIONS.map((s) => tile(s.id).main)).toEqual(['PSG – Lyon', 'KC – M8', 'Rien de prévu', 'Rien en cours', 'Rien de prévu', 'Pas encore choisi', 'Aucune pièce', 'Aucun set', 'Rien ce mois', 'Rien de prévu', 'Aucune tâche', 'Rien à acheter', 'Rien à ne pas oublier', 'Aucun lieu à tester'])
  })
  it('prochain événement : aujourd’hui ou plus tard', () => {
    expect([tile('foot').small, tile('esport').small]).toEqual(['Aujourd’hui 21:00', 'ven. 15 · 18:00'])
  })
  it('prochain événement perso : toute la journée ou commencé hier, sans heure trompeuse', () => {
    const small = (e: Partial<AppData['events'][number]>) => tileOf('sorties', { data: emptyData(), agenda: buildAgenda({ events: [{ id: 'e', section: 'sorties', title: 'X', start: '2027-01-08T00:00', ...e }] }), now }).small
    expect([small({ allDay: true }), small({ allDay: true, start: '2027-01-10T00:00' }), small({ start: '2027-01-07T18:00', end: '2027-01-09T10:00' }), small({ start: '2027-01-07T00:00', allDay: true })]).toEqual(['Aujourd’hui', 'dim. 10', 'Aujourd’hui', undefined])
  })
  it('travail : fait sur total, avec la barre', () => {
    const t = (id: string, done: boolean, date = D) => ({ id, text: id, done, date })
    expect(tile('travail', { tasks: [t('a', true), t('b', false), t('c', false), t('d', false), t('e', true, '2027-01-07')] })).toEqual({ main: '1/4 tâches', progress: 0.25 })
  })
  it('parfum et tenue du jour', () => {
    const perfumes = [{ id: 'p', name: 'Oud', brand: 'MFK' }, { id: 'q', name: 'Gris', brand: 'Dior' }] as AppData['perfumes']
    expect([tile('parfum', { perfumes, perfumeLog: { [D]: 'p' } }), tile('parfum', { perfumes, perfumeLog: { [D]: 'p+q' } })]).toEqual([{ main: 'Oud', small: 'MFK' }, { main: 'Oud + Gris', small: 'layering' }])
    expect([tile('style', { wears: [wear('a', 'Hoodie')] }).main, tile('style', { wears: [wear('a', 'Hoodie')], wearLog: { [D]: 'a+parti' } }).main]).toEqual(['Pas encore noté', 'Hoodie'])
  })
  it('budget : solde réel du mois et reste par jour', () => {
    const tx = (id: string, kind: 'depense' | 'revenu', amount: number, date = D) => ({ id, label: id, amount, kind, category: 'x', date })
    expect(tile('budget', { transactions: [tx('s', 'revenu', 2400, '2027-01-02'), tx('l', 'depense', 1200)] })).toMatchObject({ main: expect.stringMatching(/^1.200/), small: expect.stringMatching(/par jour d’ici fin du mois/) })
    expect(tile('budget', { transactions: [tx('l', 'depense', 50)] }).small).toMatch(/dépensés ce mois/)
  })
  it('listes : courses, Lego, séries', () => {
    expect(tile('courses', { shopping: [{ id: '1', name: 'Pain' }, { id: '2', name: 'Lait', done: true }, { id: '3', name: 'Sel' }] as AppData['shopping'] })).toEqual({ main: '2 à acheter', small: 'Pain, Sel' })
    expect(tile('medias', { medias: [{ id: 'm', kind: 'serie', title: 'Severance', status: 'en-cours', progress: 'S2E5' }, { id: 'n', kind: 'film', title: 'Dune', status: 'en-cours' }] })).toEqual({ main: 'Severance', small: 'S2E5 · +1' })
    const wait = (day: string) => tile('medias', { medias: [{ id: 'm', kind: 'serie', title: 'Severance', status: 'termine', sequel: { season: 3, day } }] })
    expect([wait('2027-02-01'), wait('2027-01-05')]).toEqual([{ main: 'Severance', small: 'En attente de la suite' }, { main: 'Severance', small: 'La suite est sortie' }])
    expect(tile('lego', { legos: [{ id: 'l', name: 'Porsche', status: 'construit', addedAt: D }] as AppData['legos'] })).toEqual({ main: 'Tout est construit', empty: true })
  })
  it('sections masquées : une seule liste pour tous les écrans', () => {
    expect(shownSections()).toHaveLength(SECTIONS.length)
    expect(shownSections({ hide: [], order: [], sections: ['lego', 'foot'] }).map((s) => s.id)).not.toContain('lego')
  })
})
