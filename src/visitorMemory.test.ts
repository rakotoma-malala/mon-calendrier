import { describe, expect, it } from 'vitest'
import { memoryStore, visitorMemory } from './visitorMemory'

describe('mémoire du visiteur', () => {
  it('jeton stable, visites comptées, prénom retenu', () => {
    const v = visitorMemory(memoryStore())
    expect(v.token()).toBe(v.token())
    expect([v.visit(), v.visit()]).toEqual([1, 2])
    v.setName('Sam')
    expect(v.name()).toBe('Sam')
  })
  it('réponses nouvelles une seule fois ; RDV validés cumulés même s’ils disparaissent', () => {
    const v = visitorMemory(memoryStore())
    const r1 = { absorb: v.absorb([{ id: 'a', status: 'accepted' }, { id: 'b', status: 'pending' }]) }
    expect(r1.absorb).toMatchObject({ accepted: 1 })
    expect(r1.absorb.fresh.map((r) => r.id)).toEqual(['a'])
    expect(v.absorb([{ id: 'a', status: 'accepted' }]).fresh).toEqual([])
    expect(v.absorb([{ id: 'b', status: 'refused' }])).toMatchObject({ accepted: 1, fresh: [{ id: 'b' }] })
    expect(v.acceptedCount()).toBe(1)
  })
  it('secrets comptés une fois, meilleur départ gardé, jours d’absence', () => {
    const v = visitorMemory(memoryStore())
    expect([v.find('feux'), v.find('feux'), v.find('om')]).toEqual([true, false, true])
    expect(v.secrets()).toEqual(['feux', 'om'])
    expect(v.bestReaction()).toBeUndefined()
    expect([v.reaction(300), v.reaction(240), v.reaction(280)]).toEqual([300, 240, 240])
    expect(v.daysAway(0 + 864e5)).toBe(0)
    expect(v.daysAway(864e5 * 32)).toBe(31)
  })
})
