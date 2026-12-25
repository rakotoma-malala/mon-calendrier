import { describe, expect, it } from 'vitest'
import { emptyData, normalizeData } from './data'
import { LISTS, type ListKey } from './lists'
import { searchAll } from './search'

const keys = Object.keys(LISTS) as ListKey[]
const load = (k: ListKey, x: unknown) => normalizeData({ version: 1, [k]: x }, '2026-12-25')

describe('chaque liste', () => {
  it.each(keys)('%s : une fiche presque vide ou pleine de bêtises ne casse ni le chargement ni la recherche', (k) => {
    const junk = Object.fromEntries(['title', 'name', 'date', 'start', 'end', 'time', 'day', 'due', 'from', 'to', 'kind', 'status', 'items', 'done', 'slots', 'dates', 'skip', 'count', 'price', 'amount', 'addedAt'].map((f) => [f, null]))
    for (const row of [{ id: 'x' }, { id: 'x', ...junk }]) {
      const d = load(k, [row, null, 'texte', { sans: 'id' }])
      expect(d[k].length).toBeLessThanOrEqual(1)
      expect(() => searchAll(d, [], 'test')).not.toThrow()
    }
    expect(load(k, 'pas une liste')[k]).toEqual([])
    expect(emptyData()[k]).toEqual([])
  })
  it.each(keys)('%s : une fiche déjà propre n’est pas changée', (k) => {
    const once = load(k, [{ id: 'x', start: '2026-12-25T10:00:00.000Z', kind: 'psg', score: [1, 0], slots: [{ start: '2026-12-25T10:00:00.000Z', end: '2026-12-25T11:00:00.000Z' }] }])
    expect(once[k].length).toBe(1)
    expect(load(k, once[k])).toEqual(once)
  })
})

it('film, jeu et Lego d’une sauvegarde abîmée : réparés', () => {
  const d = normalizeData({ version: 1, medias: [{ id: 'm' }], games: [{ id: 'g', title: 'GTA VI', status: '?' }], legos: [{ id: 'l' }] }, '2026-12-25')
  expect([d.medias[0], d.games[0], d.legos[0]]).toMatchObject([{ title: '', kind: 'film', status: 'a-voir' }, { title: 'GTA VI', status: 'a-jouer' }, { name: '', status: 'a-construire', addedAt: '2026-12-25' }])
})
it('clé du partage abîmée : partage coupé plutôt que des erreurs sans fin ; RDV à annuler gardés', () => {
  const share = { id: 'a', owner: 'b', cancel: ['r1', 3] }
  expect([normalizeData({ version: 1, share: { id: 'a' } }).share, normalizeData({ version: 1, share }).share]).toEqual([undefined, { id: 'a', owner: 'b', cancel: ['r1'] }])
})
