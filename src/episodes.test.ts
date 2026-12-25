import { expect, it } from 'vitest'
import { airings, episodeItems, showOf, type Show } from './episodes'
import type { Media } from './types'

const D = '2027-01-04'
const shows: Show[] = [
  ['One Piece', '', 2023, [['2027-03-01', 3, 1]]], ['One Piece', '', 1999, [['2027-01-10', 23, 1150]]],
  ['La Casa de papel', 'Money Heist', 2017, [[D, 6, 1], [D, 6, 2], [D, 6, 3], ['2027-01-11', 6, 4]]],
  ['Lupin', '', 2021, [['2027-01-03', 4, 1], ['2027-01-20', 4, 2]]], ['Nouvelle', '', 0, [['2027-02-01', 1, 1]]],
]
const m = (title: string, status: Media['status'] = 'en-cours', year?: number, kind: Media['kind'] = 'serie'): Media => ({ id: title + (year ?? ''), kind, title, status, year })
const said = (l: Media[]) => airings(l, shows, D).map((a) => `${a.day.slice(5)} ${a.label}`)

it('retrouve la série par son titre français ou original, et l’année départage les homonymes', () => {
  expect([showOf(m('one piece', 'en-cours', 1999), shows)?.[2], showOf(m('One Piece'), shows)?.[2], showOf(m('Money heist'), shows)?.[0]]).toEqual([1999, 2023, 'La Casa de papel'])
  expect([showOf(m('Lupin', 'en-cours', 2020), shows)?.[2], showOf(m('Lupin', 'en-cours', 1995), shows), showOf(m('Nouvelle', 'en-cours', 2027), shows)?.[0], showOf(m('!!!'), shows)]).toEqual([2021, undefined, 'Nouvelle', undefined])
})
it('en cours : chaque jour d’épisodes ; le passé disparaît', () => {
  expect(said([m('La Casa de papel')])).toEqual(['01-04 Saison 6 · E1 à E3', '01-11 S6 · E4'])
  expect(said([m('Lupin')])).toEqual(['01-20 S4 · E2'])
})
it('à voir ou terminée : seulement un début de saison', () => {
  expect(said([m('La Casa de papel', 'termine'), m('Lupin', 'a-voir'), m('Nouvelle', 'a-voir')])).toEqual(['01-04 Saison 6 · E1 à E3', '02-01 Début de la série · E1'])
})
it('« je n’attends plus la suite » : plus dans l’agenda', () => { expect(said([{ ...m('La Casa de papel', 'termine'), sequel: false }])).toEqual([]) })
it('un film ou un livre du même titre : rien ; dans l’agenda, une ligne « toute la journée » jamais publiée', () => {
  expect(said([m('Lupin', 'en-cours', undefined, 'livre')])).toEqual([])
  expect(episodeItems([m('Lupin')], shows, D)).toEqual([{ id: 'ep-Lupin-2027-01-20', kind: 'episode', section: 'medias', sub: 'en-cours', title: '📺 Lupin', bits: { info: 'S4 · E2' }, start: '2027-01-20T00:00', allDay: true }])
})
