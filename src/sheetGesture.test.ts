import { describe, expect, it } from 'vitest'
import { dragPosition, shouldClose } from './sheetGesture'

const samples = (step: number, dt: number, n = 5) => Array.from({ length: n }, (_, i) => ({ y: i * step, t: i * dt }))

describe('geste du panneau', () => {
  const h = 200
  it('petit tirage lent (40 px, ~170 px/s) → revient', () => {
    expect(shouldClose(40, samples(5, 30), h)).toBe(false)
  })
  it('lancer rapide, même court (~3 700 px/s) → ferme', () => {
    expect(shouldClose(60, samples(30, 8), h)).toBe(true)
  })
  it('tiré lentement au-delà de la moitié → ferme', () => {
    expect(shouldClose(120, samples(1, 100), h)).toBe(true)
  })
  it('vers le haut : élastique (200 px → 80 px environ), jamais au-delà', () => {
    expect(Math.round(dragPosition(0, -200))).toBe(-80)
    expect(dragPosition(0, -100000)).toBeGreaterThan(-300) // limite : 300 px
    expect(dragPosition(10, 25)).toBe(35)
  })
})
