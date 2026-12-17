import { describe, expect, it } from 'vitest'
import { collectionOps } from './collections'

describe('collections perso', () => {
  const list = [{ id: 'a', t: 1 }, { id: 'b', t: 2 }]
  it('save : ajoute une fiche nouvelle, remplace une fiche existante à sa place', () => {
    expect(collectionOps.upsert(list, { id: 'c', t: 3 }).map((x) => x.id)).toEqual(['a', 'b', 'c'])
    expect(collectionOps.upsert(list, { id: 'a', t: 9 })).toEqual([{ id: 'a', t: 9 }, { id: 'b', t: 2 }])
  })
  it('patch ne touche que la fiche visée ; remove la retire', () => {
    expect(collectionOps.patch(list, 'b', { t: 5 })).toEqual([{ id: 'a', t: 1 }, { id: 'b', t: 5 }])
    expect(collectionOps.remove(list, 'a')).toEqual([{ id: 'b', t: 2 }])
  })
})
