import { describe, expect, it } from 'vitest'
import { firstHour, JOURNEE, layoutDay } from './dayLayout'

const d = (hm: string) => new Date(`2026-12-16T${hm}`)

describe('mise en page de la Journée', () => {
  it('la journée de travail 9h–18h couvre 9 heures', () => {
    const { bands } = layoutDay([{ start: d('09:00'), end: d('18:00') }], [])
    expect(bands[0]).toMatchObject({ top: 9 * JOURNEE.hour, height: 9 * JOURNEE.hour })
  })
  it('un rendez-vous occupe toute sa durée', () => {
    const { blocks } = layoutDay([], [{ start: d('14:00'), end: d('17:30') }])
    expect(blocks[0]).toMatchObject({ top: 14 * JOURNEE.hour, height: 3.5 * JOURNEE.hour, col: 0, cols: 1 })
  })
  it('deux éléments qui se chevauchent sont côte à côte, pas superposés', () => {
    const { blocks } = layoutDay([], [{ start: d('14:15') }, { start: d('14:00'), end: d('16:00') }, { start: d('17:00') }])
    expect(blocks.map((b) => [b.col, b.cols])).toEqual([[0, 2], [1, 2], [0, 1]])
    expect(blocks[1].top).toBe(14.25 * JOURNEE.hour)
  })
  it('la frise couvre toute la journée : un GP à 5h est à sa place ; une fin à minuit va jusqu’en bas', () => {
    const { blocks, bands, height } = layoutDay([{ start: d('20:00'), end: new Date('2026-12-17T00:00') }], [{ start: d('05:00') }])
    expect(blocks[0].top).toBe(5 * JOURNEE.hour)
    expect(bands[0].top + bands[0].height).toBe(height)
  })
  it('nuit vide repliée : 7 h, ou plus tôt s’il s’y passe quelque chose', () => {
    const gp = [{ start: d('05:30') }]
    expect([firstHour([]), firstHour([{ start: d('09:00') }]), firstHour(gp), firstHour([], d('02:10'))]).toEqual([7, 7, 5, 2])
    const { blocks, height } = layoutDay([], gp, { ...JOURNEE, start: firstHour(gp) })
    expect([blocks[0].top, height]).toEqual([.5 * JOURNEE.hour, 19 * JOURNEE.hour])
  })
})
