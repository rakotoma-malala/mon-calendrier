import { describe, expect, it } from 'vitest'
import { noteOfVisit, ACTIVITIES, activityMotif, konamiStep, KONAMI_LENGTH, requestHeadline, swipe, tease, type Move, raceNote, badge, dateEgg, newAnswers, wordEgg, timeEgg, liveMatch, habit, rollMask, UNICORN } from './fun'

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

describe('easter eggs saison 2', () => {
  it('mots magiques', () => {
    expect(wordEgg("Sam, je t'aime", 'Mololo')?.rain).toBe('💖')
    expect(wordEgg('vroum vroum', 'Mololo')?.gp).toBe(true)
    expect(wordEgg('SIUUUU', 'Mololo')?.rain).toBe('⚽')
    expect(wordEgg('Sam', 'Mololo')).toBeNull()
  })
  it('moments', () => {
    expect(timeEgg(new Date('2026-12-16T00:00:30'))).toMatch(/Minuit/)
    expect(timeEgg(new Date('2026-11-13T12:00'))).toMatch(/hantée/)
    expect(timeEgg(new Date('2026-12-16T12:00'))).toBeNull()
  })
  it('match en direct', () => {
    const ev = [{ section: 'foot', title: 'PSG – OM', start: '2026-12-16T20:00:00' }]
    expect(liveMatch(ev, new Date('2026-12-16T21:00:00'), 'Mololo')).toMatch(/DIRECT/)
    expect(liveMatch(ev, new Date('2026-12-16T23:00:00'), 'Mololo')).toBeNull()
  })
  it('habitude et licorne', () => {
    expect(habit('2026-12-10T19:00:00', new Date('2026-12-18T19:00:00'))).toMatch(/19h/)
    expect(habit('2026-12-10T19:00:00', new Date('2026-12-18T20:00:00'))).toBeNull()
    expect(rollMask(0, () => 0.01)).toBe(UNICORN)
    expect(rollMask(0, () => 0.5)).toBe('😎')
  })
})

describe('petit mot qui tourne', () => {
  it('une phrase différente à chaque visite, puis on recommence', () => {
    const n = 'Dispo pour un verre / Ministre des Siestes /  / En pole position '
    expect([1, 2, 3, 4].map((v) => noteOfVisit(n, v))).toEqual(['Dispo pour un verre', 'Ministre des Siestes', 'En pole position', 'Dispo pour un verre'])
  })
  it('une seule phrase ou rien', () => {
    expect(noteOfVisit('Salut', 7)).toBe('Salut')
    expect(noteOfVisit(' / ', 1)).toBeUndefined()
    expect(noteOfVisit(undefined, 1)).toBeUndefined()
  })
})
