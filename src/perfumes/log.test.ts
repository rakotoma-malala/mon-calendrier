import { describe, expect, it } from 'vitest'
import { bySeason, frequency, lastWorn, setNone, toggleWorn, topLayerings, wornOn, type Log } from './log'

describe('journal des parfums', () => {
  it('layering : ajouter, retirer, revenir à rien ; les anciens jours à un parfum restent lisibles', () => {
    let log: Log = { '2026-12-01': 'a' }
    expect(wornOn(log, '2026-12-01')).toEqual(['a'])
    log = toggleWorn(log, '2026-12-24', 'a'); log = toggleWorn(log, '2026-12-24', 'b')
    expect(wornOn(log, '2026-12-24')).toEqual(['a', 'b'])
    log = toggleWorn(log, '2026-12-24', 'a')
    expect(wornOn(log, '2026-12-24')).toEqual(['b'])
    log = toggleWorn(log, '2026-12-24', 'b')
    expect(wornOn(log, '2026-12-24')).toBeUndefined()
    expect(wornOn(setNone(log, '2026-12-24'), '2026-12-24')).toEqual([])
  })
  it('fréquence : un layering compte pour chaque parfum ; « aucun » ne compte pas', () => {
    const log = { '2026-12-01': 'a', '2026-12-02': 'a+b', '2026-12-03': 'aucun', '2026-07-01': 'b' }
    expect(frequency(log)).toEqual([{ id: 'a', count: 2 }, { id: 'b', count: 2 }])
    expect(lastWorn(log, 'b')).toBe('2026-12-02')
  })
  it('par saison (décembre = hiver) et layerings préférés', () => {
    const log = { '2026-12-01': 'a', '2026-01-10': 'a+b', '2026-07-01': 'b', '2026-07-02': 'b+a' }
    const s = bySeason(log)
    expect(s.find((x) => x.season === 'Hiver')!.top[0]).toEqual({ id: 'a', count: 2 })
    expect(s.find((x) => x.season === 'Été')!.top[0]).toEqual({ id: 'b', count: 2 })
    expect(topLayerings(log)).toEqual([{ ids: ['a', 'b'], count: 2 }])
  })
})
