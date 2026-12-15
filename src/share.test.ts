import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { busySlots, slotState } from './share'
import { defaultWork, workItems } from './work'

describe('partage occupé / libre', () => {
  const w = { ...defaultWork, days: { '2026-12-16': 'tt' as const, '2026-12-17': 'conge' as const }, meetings: [{ id: 'm1', title: 'Point secret', start: '10:00', end: '11:00', weekday: 1 }] }
  const agenda = buildAgenda({
    events: [{ id: 'e1', section: 'sorties', title: 'Resto avec Léa', start: new Date('2026-12-19T20:00').toISOString(), end: new Date('2026-12-19T22:00').toISOString() }],
    tasks: [{ id: 't1', date: '2026-12-18', text: 'Rapport', done: false, start: '14:00', end: '15:00' }],
    extra: workItems(w, '2026-12-14', '2027-02-01'),
  })
  const slots = busySlots(agenda.items, new Date('2026-12-15T08:00'))
  const at = (d: string) => slots.filter((s) => s.s.startsWith(new Date(`${d}T12:00`).toISOString().slice(0, 10)) || new Date(s.s).getDate() === +d.slice(8))

  it('bureau occupé, télétravail peut-être, congé libre, tâches ignorées', () => {
    expect(at('2026-12-15').map((s) => s.k)).toEqual(['busy'])
    expect(at('2026-12-16').map((s) => s.k)).toEqual(['maybe'])
    expect(at('2026-12-17')).toEqual([])
    expect(at('2026-12-18').map((s) => s.k)).toEqual(['busy']) // journée de bureau seulement, pas la tâche
    expect(at('2026-12-19').map((s) => s.k)).toEqual(['busy']) // samedi : l'événement perso
  })
  it('aucun texte publié ; 4 semaines maximum', () => {
    expect(JSON.stringify(slots)).not.toMatch(/Léa|Point|Rapport|Resto/)
    expect(Object.keys(slots[0]).sort()).toEqual(['e', 'k', 's'])
    expect(slots.every((s) => new Date(s.s) < new Date('2027-01-13T00:00'))).toBe(true)
  })
  it('état d’un créneau demandé', () => {
    expect(slotState(slots, new Date('2026-12-15T10:00'), new Date('2026-12-15T11:00'))).toBe('busy')
    expect(slotState(slots, new Date('2026-12-16T10:00'), new Date('2026-12-16T11:00'))).toBe('maybe')
    expect(slotState(slots, new Date('2026-12-17T10:00'), new Date('2026-12-17T11:00'))).toBe('free')
  })
})

describe('créneau déjà demandé', () => {
  it('pending passe avant peut-être, après occupé', () => {
    const s = [{ s: '2026-12-16T18:00:00.000Z', e: '2026-12-16T19:00:00.000Z', k: 'pending' as const }]
    expect(slotState(s, new Date('2026-12-16T18:30:00Z'), new Date('2026-12-16T19:30:00Z'))).toBe('pending')
    expect(slotState(s, new Date('2026-12-16T19:00:00Z'), new Date('2026-12-16T20:00:00Z'))).toBe('free')
  })
})

describe('dispo portée par l’élément', () => {
  it('le libellé ne compte pas, seule `dispo` décide', () => {
    const at = '2026-12-16T10:00:00.000Z'
    const items = [
      { id: 'a', section: 'travail' as const, title: '🏠 Télétravail', start: at, end: '2026-12-16T11:00:00.000Z', dispo: 'busy' as const },
      { id: 'b', section: 'sorties' as const, title: 'Resto', start: at },
    ]
    expect(busySlots(items, new Date('2026-12-15T08:00')).map((s) => s.k)).toEqual(['busy'])
  })
})
