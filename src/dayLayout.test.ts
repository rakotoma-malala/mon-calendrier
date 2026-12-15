import { describe, expect, it } from 'vitest'
import { JOURNEE, layoutDay } from './dayLayout'

const d = (hm: string) => new Date(`2026-12-16T${hm}`)

describe('mise en page de la Journée', () => {
  it('la journée de travail 9h–18h couvre 9 heures', () => {
    const { bands } = layoutDay([{ start: d('09:00'), end: d('18:00') }], [])
    expect(bands[0]).toMatchObject({ top: 1 * JOURNEE.hour, height: 9 * JOURNEE.hour })
  })
  it('deux éléments rapprochés sont empilés, pas superposés', () => {
    const { blocks } = layoutDay([], [{ start: d('14:15') }, { start: d('14:00') }])
    expect(blocks.map((b) => b.top)).toEqual([6 * JOURNEE.hour, 6 * JOURNEE.hour + JOURNEE.block + 4])
  })
  it('un élément avant 8h est ramené en haut ; une fin à minuit va jusqu’en bas', () => {
    const { blocks, bands, height } = layoutDay([{ start: d('20:00'), end: new Date('2026-12-17T00:00') }], [{ start: d('06:30') }])
    expect(blocks[0].top).toBe(0)
    expect(bands[0].top + bands[0].height).toBe(height)
  })
})
