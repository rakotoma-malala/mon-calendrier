import { describe, expect, it } from 'vitest'
import { pitchLines, shortName } from './lineupLayout'

// Vraies données ESPN : PSG – Mamelodi Sundowns, 16/12/2026
const psg = [
  ['Safonov', 'G', 1], ['Pacho', 'CD-L', 6], ['Marquinhos', 'CD-R', 5], ['Mendes', 'LB', 3], ['Hakimi', 'RB', 2],
  ['Vitinha', 'CM', 4], ['Neves', 'LM', 8], ['Zaïre-Emery', 'RM', 7], ['Mayulu', 'F', 9], ['Torres', 'LF', 11], ['Dembélé', 'RF', 10],
].map(([name, pos, place]) => ({ name: name as string, pos: pos as string, place: place as number }))
const sundowns = [
  ['Williams', 'G', 1], ['Khoza', 'CD', 5], ['Mvala', 'CD-L', 4], ['Ndamane', 'CD-R', 6], ['Lunga', 'LB', 3], ['Matuludi', 'RB', 2],
  ['Tau', 'CM-L', 10], ['Aubaas', 'CM-R', 8], ['Mokoena', 'LM', 11], ['Morena', 'RM', 7], ['Allende', 'F', 9],
].map(([name, pos, place]) => ({ name: name as string, pos: pos as string, place: place as number }))
const names = (l: { name: string }[][]) => l.map((x) => x.map((p) => p.name))

describe('compos sur le terrain', () => {
  it('4-3-3 : gardien, 4 défenseurs de gauche à droite, 3 milieux, 3 attaquants', () => {
    expect(names(pitchLines(psg, '4-3-3'))).toEqual([
      ['Safonov'], ['Mendes', 'Pacho', 'Marquinhos', 'Hakimi'], ['Neves', 'Vitinha', 'Zaïre-Emery'], ['Torres', 'Mayulu', 'Dembélé'],
    ])
  })
  it('5-4-1', () => {
    expect(names(pitchLines(sundowns, '5-4-1'))).toEqual([
      ['Williams'], ['Lunga', 'Mvala', 'Khoza', 'Ndamane', 'Matuludi'], ['Mokoena', 'Tau', 'Aubaas', 'Morena'], ['Allende'],
    ])
  })
  it('formation illisible : lignes par poste', () => {
    expect(pitchLines(psg, undefined).length).toBe(4)
  })
  it('nom court', () => {
    expect(shortName('Ousmane Dembélé')).toBe('Dembélé')
    expect(shortName('Marquinhos')).toBe('Marquinhos')
    expect(shortName('Bathusi Jurry Aubaas')).toBe('Aubaas')
    expect(shortName('Aiden van Wyk')).toBe('van Wyk')
  })
})
