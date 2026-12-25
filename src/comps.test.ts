import { describe, expect, it } from 'vitest'
import { compName } from './comps'

describe('compName : les compétitions en français', () => {
  it.each([
    ['UEFA Champions League', 'Ligue des champions'], ['French Ligue 1', 'Ligue 1'], ['Coupe de France', 'Coupe de France'], ['French Trophee des Champions', 'Trophée des champions'],
    ['FIFA Intercontinental Cup', 'Coupe intercontinentale'], ['UEFA Super Cup', 'Supercoupe d’Europe'], ['FIFA Club World Cup', 'Coupe du monde des clubs'], ['Club Friendly', 'Amical'],
  ])('%s', (en, fr) => expect(compName(en)).toBe(fr))
  it('inconnue : le nom reçu', () => expect(compName('Emirates Cup')).toBe('Emirates Cup'))
})
