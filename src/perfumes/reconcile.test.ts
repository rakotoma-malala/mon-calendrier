import { describe, expect, it } from 'vitest'
import type { Perfume } from '../types'
import { fillEmptyNotes, planImport, type ImportEntry } from './reconcile'

const P = (o: Partial<Perfume>): Perfume => ({ id: 'x', name: '', brand: '', list: 'collection', notes: { top: '', heart: '', base: '' }, seasons: [], moments: [], addedAt: '2026-01-01', ...o } as Perfume)
const E = (o: Partial<ImportEntry>): ImportEntry => ({ name: '', brand: '', list: 'collection', notes: { top: 'a', heart: 'b', base: 'c' }, seasons: ['Hiver'], moments: [], ...o } as ImportEntry)
const neu = (e: Omit<Perfume, 'id' | 'addedAt'>) => ({ ...e, id: 'new', addedAt: '2026-12-17' }) as Perfume

describe('import de la collection de parfums', () => {
  it('retrouve ma fiche malgré une autre écriture de la marque et ne touche pas à ce que j’ai saisi', () => {
    const mine = P({ name: 'Ombre Nomade', brand: 'LV', notes: { top: 'à moi', heart: '', base: '' } })
    const { result, missing } = planImport([mine], [E({ name: 'Ombre Nomade', brand: 'Louis Vuitton' })], [], neu)
    expect(missing).toEqual([])
    expect(result[0].notes).toEqual({ top: 'à moi', heart: 'b', base: 'c' })
  })
  it('une autre orthographe connue (alias) est reconnue et renommée', () => {
    const { result } = planImport([P({ name: 'gold fields' })], [E({ name: 'Goldfields', aliases: ['Gold Fields'] })], [], neu)
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Goldfields')
  })
  it('un parfum déjà importé puis supprimé ne revient pas', () => {
    const { missing, result } = planImport([], [E({ name: 'Lust in Paradise' })], ['lustinparadise'], neu)
    expect(missing).toEqual([])
    expect(result).toEqual([])
  })
  it('un parfum absent est ajouté, et noté comme importé', () => {
    const { result, done } = planImport([], [E({ name: 'Lust in Paradise', aliases: ['x'] })], [], neu)
    expect(result[0]).toMatchObject({ id: 'new', name: 'Lust in Paradise' })
    expect(result[0]).not.toHaveProperty('aliases')
    expect(done).toEqual(['lustinparadise'])
  })
  it('fiche corrigée (EDP → Extrait) : remplacée seulement si les notes sont encore les anciennes importées', () => {
    const entry = E({ name: 'Lust in Paradise Extrait', aliases: ['Lust in Paradise'], replaces: { top: 'old' }, notes: { top: 'new', heart: 'h', base: 'b' } })
    const untouched = planImport([P({ name: 'Lust in Paradise', notes: { top: 'old', heart: 'h0', base: 'b0' } })], [entry], [], neu).result[0]
    expect(untouched).toMatchObject({ name: 'Lust in Paradise Extrait', notes: { top: 'new', heart: 'h', base: 'b' } })
    const edited = planImport([P({ name: 'Lust in Paradise', notes: { top: 'à moi', heart: '', base: '' } })], [entry], [], neu).result[0]
    expect(edited.notes.top).toBe('à moi')
  })
  it('notes toutes vides complétées depuis le catalogue ; fiche remplie laissée telle quelle (même objet)', () => {
    const empty = P({ name: 'Imagination', brand: 'Louis Vuitton' }), full = P({ name: 'Imagination', notes: { top: 'à moi', heart: '', base: '' } })
    const [a, b] = fillEmptyNotes([empty, full], [{ name: 'Imagination', brand: 'Louis Vuitton', notes: { top: 'cédrat', heart: 'thé', base: 'ambre' }, seasons: [], moments: [], description: '' }])
    expect(a.notes.top).toBe('cédrat')
    expect(b).toBe(full)
  })
})
