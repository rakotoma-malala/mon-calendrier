import { describe, expect, it } from 'vitest'
import { ACTIVITIES, activityMotif, konamiStep, KONAMI_LENGTH, requestHeadline, swipe, tease, type Move } from './fun'

describe('page partagée fun', () => {
  it('code tactile : la bonne séquence gagne, une erreur repart de zéro', () => {
    const run = (ms: Move[]) => ms.reduce(konamiStep, 0)
    const ok: Move[] = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'tap', 'tap']
    expect(run(ok)).toBe(KONAMI_LENGTH)
    expect(run(['up', 'up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'tap', 'tap'])).toBe(KONAMI_LENGTH)
    expect(run(['up', 'tap'])).toBe(0)
  })
  it('glissements', () => {
    expect(swipe(5, -3)).toBe('tap')
    expect(swipe(0, -80)).toBe('up')
    expect(swipe(90, 10)).toBe('right')
  })
  it('taquineries : seulement sur ce que la personne saisit', () => {
    expect(tease({ name: 'Sam du PSG' })).toMatch(/Paris/)
    expect(tease({ name: 'Sam', start: new Date('2026-12-16T03:00') })).toMatch(/sérieux/)
    expect(tease({ name: 'Sam', start: new Date('2026-12-21T09:30') })).toMatch(/lundi/)
    expect(tease({ name: 'Sam', start: new Date('2026-12-16T19:00') })).toBeNull()
  })
  it('titre côté propriétaire', () => {
    expect(requestHeadline('Sam', activityMotif(ACTIVITIES[0]))).toBe('🍻 Sam veut boire un verre')
    expect(requestHeadline('Sam', 'appel')).toBe('Sam · appel')
  })
})
