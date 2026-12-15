import { describe, expect, it } from 'vitest'
import { ACTIVITIES, activityMotif, konamiStep, KONAMI_LENGTH, requestHeadline, swipe, tease, type Move, raceNote, badge, dateEgg, newAnswers } from './fun'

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

describe('chaleur', () => {
  it('jour de course : seulement PSG / moto / esport', () => {
    const ev = [{ section: 'foot', title: 'Lens – Lille', start: '2026-12-16T20:00:00Z' }, { section: 'foot', title: 'PSG – OM', start: '2026-12-17T20:00:00Z' }]
    expect(raceNote(ev, '2026-12-16', 'Mololo')).toBeNull()
    expect(raceNote(ev, '2026-12-17', 'Mololo')).toMatch(/PSG/)
  })
  it('badges', () => {
    expect([0, 1, 3, 10].map(badge)).toEqual([null, '🔰 Rookie', '⭐ Habitué', '🏆 Champion du monde'])
  })
  it('dates spéciales', () => {
    expect(dateEgg('2027-04-26', 'Sam', 'Mololo')).toMatch(/anniversaire/)
    expect(dateEgg('2026-12-16', 'mololo', 'Mololo')).toMatch(/qui/)
    expect(dateEgg('2026-12-16', 'Sam', 'Mololo')).toBeNull()
  })
  it('réponses vues une seule fois', () => {
    const mine = [{ id: 'a', status: 'accepted' }, { id: 'b', status: 'pending' }]
    expect(newAnswers(mine, {})).toHaveLength(1)
    expect(newAnswers(mine, { a: 'accepted' })).toHaveLength(0)
  })
})
