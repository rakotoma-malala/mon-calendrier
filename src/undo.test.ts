import { describe, expect, it } from 'vitest'
import { emptyData } from './data'
import { undoOf } from './undo'
import type { AppData } from './types'

/** Tous les champs, même les facultatifs : TypeScript refuse d'en oublier un */
const full: Required<AppData> = {
  ...(emptyData() as Required<AppData>),
  challenge: { since: '2026-12-01' }, city: { name: 'Lyon', lat: 45, lon: 4 }, reaction: 212, yearSeen: 2025, share: { id: 'a', owner: 'b' }, perfumesImported: ['x'], layout: { hide: ['bilan'], order: [], sections: [] },
}
const { version: _, ...fields } = full
const keys = Object.keys(fields) as (keyof typeof fields)[]
const run = (before: object, after: object, now = after) => undoOf(before as AppData, after as AppData)(now as AppData) as unknown as Record<string, unknown>

describe('annuler marche pour chaque champ', () => {
  it.each(keys)('%s : retiré, puis remis', (k) => {
    const v: unknown = full[k], filled = Array.isArray(v) ? [{ id: 'x' }, { id: 'y' }] : typeof v === 'object' ? { ...v, clé: 'avant' } : v
    const before = { ...full, [k]: filled }
    for (const gone of [Array.isArray(v) ? [] : typeof v === 'object' ? { ...v } : undefined, undefined]) expect(run(before, { ...before, [k]: gone })[k]).toEqual(filled)
  })
  it.each(keys)('%s : modifié, puis remis', (k) => {
    const v: unknown = full[k], [a, b] = Array.isArray(v) ? [[{ id: 'x', n: 1 }], [{ id: 'x', n: 2 }]] : typeof v === 'object' ? [{ ...v, clé: 'avant' }, { ...v, clé: 'après' }] : ['avant', 'après']
    expect(run({ ...full, [k]: a }, { ...full, [k]: b })[k]).toEqual(a)
  })
})

describe('ce qui a été fait depuis est gardé', () => {
  it('dictionnaire : seule la clé changée revient, une clé ajoutée repart', () => {
    const before = { ...full, wearLog: { lundi: 'a', mardi: 'b' } }, after = { ...full, wearLog: { mardi: 'c', jeudi: 'd' } }
    expect(run(before, after, { ...after, wearLog: { mardi: 'c', jeudi: 'd', vendredi: 'e' } }).wearLog).toEqual({ lundi: 'a', mardi: 'b', vendredi: 'e' })
  })
  it('liste : les fiches reviennent à leur place, celles ajoutées depuis restent', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
    expect(run({ ...full, tasks: [a, b, c] }, { ...full, tasks: [a, c] }, { ...full, tasks: [a, c, d] }).tasks).toEqual([a, b, c, d])
  })
  it('réunion annulée une seule semaine', () => {
    const m = { id: 'm', title: 'Point', start: '10:00', weekday: 1 }, work = { ...full.work, meetings: [m] }
    const after = { ...full, work: { ...work, meetings: [{ ...m, exceptions: { '2026-12-28': { cancelled: true } } }] } }
    expect(run({ ...full, work }, after, { ...after, work: { ...after.work, start: '08:00' } }).work).toEqual({ ...work, start: '08:00' })
  })
  it('rien de changé : même référence', () => { expect(run(full, full)).toBe(full) })
})
