import { describe, expect, it } from 'vitest'
import { occurrences } from './budget/logic'
import { onDay } from './agenda'
import type { Recurring } from './types'

const rec = (p: Partial<Recurring>): Recurring => ({ id: 'r', kind: 'depense', label: 'x', amount: 10, category: 'c', frequency: 'mensuel', start: '2026-01-31', ...p })

describe('budget : échéances', () => {
  it('mensuel le 31 : borné au dernier jour du mois, et passage d’année sans mois 13/14', () => {
    const o = occurrences(rec({ start: '2026-11-30' }), '2027-03-31')
    expect(o).toEqual(['2026-11-30', '2026-12-30', '2027-01-30', '2027-02-28', '2027-03-30'])
    const o31 = occurrences(rec({ start: '2026-01-31' }), '2026-04-30')
    expect(o31).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
  })

  it('dernier jour ouvré : jamais un samedi ou un dimanche', () => {
    const o = occurrences(rec({ start: '2026-01-01', rule: 'dernier-ouvre' }), '2026-12-31')
    expect(o).toHaveLength(12)
    for (const d of o) expect([0, 6]).not.toContain(new Date(`${d}T12:00`).getDay())
    expect(o).toContain('2026-05-29') // le 31 mai 2026 est un dimanche
  })

  it('dates personnalisées : triées, sans doublon, bornées', () => {
    const o = occurrences(rec({ frequency: 'dates', dates: ['2026-03-10', '2026-01-05', '2026-03-10', '2027-01-01'] }), '2026-12-31')
    expect(o).toEqual(['2026-01-05', '2026-03-10'])
  })
})

describe('agenda : événements sur plusieurs jours', () => {
  const ev = { start: new Date('2026-12-19T00:00').toISOString(), end: new Date('2026-12-21T23:59').toISOString() }
  it('apparaît chaque jour du début à la fin, pas avant ni après', () => {
    expect(['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'].map((k) => onDay(ev, k))).toEqual([false, true, true, true, false])
  })
  it('sans fin : seulement le jour du début', () => {
    expect(onDay({ start: ev.start }, '2026-12-20')).toBe(false)
  })
})
