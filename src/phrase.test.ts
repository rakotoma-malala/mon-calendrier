import { describe, expect, it } from 'vitest'
import { emptyData } from './data'
import { addPhrase, missing, phraseWhen, readPhrase, type PhraseKind } from './phrase'

// Jeudi 24 décembre 2026, 14 h 20
const now = new Date('2026-12-24T14:20'), today = '2026-12-24'
const read = (s: string, force?: PhraseKind) => readPhrase(s, now, { force, usuals: ['Pain de mie complet'] })!
const short = (s: string, force?: PhraseKind) => { const p = read(s, force); return [p.kind, p.title, p.day.slice(5), p.time, p.end].filter((x) => x !== undefined).join(' | ') }

describe('une phrase et c’est noté : événements', () => {
  it.each([
    ['dîner avec Léa vendredi 20h', 'perso | Dîner avec Léa | 12-25 | 20:00'],
    ['Vendredi à 20h30 dîner avec Léa', 'perso | Dîner avec Léa | 12-25 | 20:30'],
    ['Dîner avec Léa vendredi à 20 heures', 'perso | Dîner avec Léa | 12-25 | 20:00'],
    ['dîner chez maman demain 8h', 'perso | Dîner chez maman | 12-25 | 20:00'],
    ['ciné samedi soir', 'perso | Ciné | 12-26 | 20:00'],
    ['ce soir foot avec Karim', 'perso | Foot avec Karim | 12-24 | 20:00'],
    ['RDV dentiste le 12 janvier à 14h30', 'perso | RDV dentiste | 01-12 | 14:30'],
    ['coiffeur le 5 à 10h', 'perso | Coiffeur | 01-05 | 10:00'],
    ['resto 12/01 19:30', 'perso | Resto | 01-12 | 19:30'],
    ['escape game samedi de 14h à 16h', 'perso | Escape game | 12-26 | 14:00 | 16:00'],
    ['foot samedi 14h-16h', 'perso | Foot | 12-26 | 14:00 | 16:00'],
    ['anniv de Tom samedi 22h-2h', 'perso | Anniv de Tom | 12-26 | 22:00 | 02:00'],
    ['brunch dimanche', 'perso | Brunch | 12-27 | 11:30'],
    ['soirée chez Paul le 31', 'perso | Soirée chez Paul | 12-31 | 20:00'],
    ['déjeuner avec Sam après-demain midi', 'perso | Déjeuner avec Sam | 12-26 | 12:00'],
    ['verre avec Inès dans 3 jours vers 19h', 'perso | Verre avec Inès | 12-27 | 19:00'],
    ['bowling samedi 2 janvier 21h', 'perso | Bowling | 01-02 | 21:00'],
    ['padel samedi 2 à 21h', 'perso | Padel | 01-02 | 21:00'],
    ['raclette chez Tom samedi à partir de 19h30', 'perso | Raclette chez Tom | 12-26 | 19:30'],
    ['massage de 2h samedi à 15h', 'perso | Massage | 12-26 | 15:00 | 17:00'],
    ['pizza samedi minuit', 'perso | Pizza | 12-27 | 00:00'],
    ['match de foot', 'perso | Match de foot | 12-24'],
    ['kiné jeudi 18h', 'perso | Kiné | 12-24 | 18:00'],
    ['kiné jeudi 9h', 'perso | Kiné | 12-31 | 09:00'],
    ['kiné mardi en huit 9h', 'perso | Kiné | 01-05 | 09:00'],
    ['voir Léa', 'perso | Voir Léa | 12-24'],
    ['concert 9h', 'perso | Concert | 12-25 | 09:00'],
  ])('%s', (text, want) => expect(short(text)).toBe(want))

  it('plusieurs jours, et ce qui revient', () => {
    expect(read('Lisbonne du 12 au 15 janvier')).toMatchObject({ kind: 'perso', title: 'Lisbonne', day: '2027-01-12', lastDay: '2027-01-15' })
    expect(read('ski ce week-end')).toMatchObject({ title: 'Ski', day: '2026-12-26', lastDay: '2026-12-27' })
    expect(read('sport tous les mardis 19h')).toMatchObject({ title: 'Sport', day: '2026-12-29', time: '19:00', repeat: 'semaine' })
    expect(read('anniversaire de Léa le 26 avril')).toMatchObject({ title: 'Anniversaire de Léa', day: '2027-04-26', repeat: 'an' })
    expect(read('anniversaire de Léa le 26 avril').time).toBeUndefined()
  })
  it('un nombre qui n’est pas une date reste dans le titre', () => {
    expect(short('dîner vendredi 4 personnes')).toBe('perso | Dîner 4 personnes | 12-25 | 20:00')
    expect(read('réviser le 31/02').title).toBe('Réviser le 31/02')
  })
})

describe('une phrase et c’est noté : dépenses, courses, tâches', () => {
  it.each([
    ['kebab 12 €', 'depense | Kebab | 12-24', 12], ['kebab 12€50', 'depense | Kebab | 12-24', 12.5], ['12,50 euros de kebab', 'depense | Kebab | 12-24', 12.5],
    ['essence 60 balles hier', 'depense | Essence | 12-23', 60], ['resto 30 € samedi', 'depense | Resto | 12-19', 30], ['billets Lisbonne 1 200 €', 'depense | Billets Lisbonne | 12-24', 1200],
    ['j’ai payé le ciné 11 €', 'depense | Ciné | 12-24', 11], ['12 € d’essence', 'depense | Essence | 12-24', 12], ['kebab 12', 'depense | Kebab | 12-24', 12], ['courses 45,30', 'depense | Courses | 12-24', 45.3], ['loyer 800 € le 5 janvier', 'depense | Loyer | 01-05', 800], ['Uber 14,80 € ce soir', 'depense | Uber | 12-24', 14.8],
  ])('%s', (text, want, amount) => { expect(short(text)).toBe(want); expect(read(text).amount).toBe(amount) })
  it('un salaire est un revenu', () => expect(read('salaire 2100 €')).toMatchObject({ kind: 'depense', income: true, amount: 2100 }))
  it('les courses', () => {
    expect(read('lait, œufs')).toMatchObject({ kind: 'courses', items: ['Lait', 'œufs'] })
    expect(read('acheter du lait, des œufs et du pain')).toMatchObject({ kind: 'courses', items: ['Lait', 'œufs', 'pain'] })
    expect(read('pain de mie complet').kind).toBe('courses')
    expect(read('courses : lait, pain')).toMatchObject({ kind: 'courses', items: ['Lait', 'pain'] })
    expect(read('avocats').kind).toBe('courses')
  })
  it('les tâches', () => {
    expect(short('appeler le client demain 10h')).toBe('tache | Appeler le client | 12-25 | 10:00')
    expect(short('envoyer le rapport')).toBe('tache | Envoyer le rapport | 12-24')
    expect(short('réunion budget lundi 14h')).toBe('tache | Réunion budget | 12-28 | 14:00')
  })
  it('changer le type à la main garde ce qui a été compris', () => {
    expect(short('appeler Léa vendredi 20h', 'perso')).toBe('perso | Appeler Léa | 12-25 | 20:00')
    expect(short('resto samedi', 'depense')).toBe('depense | Resto | 12-19')
    expect(missing(read('resto samedi', 'depense'))).toMatch(/prix/)
    expect(missing(read('demain 20h'))).toMatch(/de quoi/)
    expect(readPhrase('  ', now)).toBeUndefined()
  })
})

describe('enregistrer la phrase', () => {
  const add = (s: string, ids = ['a', 'b', 'c']) => addPhrase(emptyData(), read(s), today, ids)
  it('événement, comme la fiche l’aurait fait', () => {
    expect(add('dîner vendredi 20h').events).toEqual([{ id: 'a', section: 'sorties', title: 'Dîner', start: new Date('2026-12-25T20:00').toISOString() }])
    expect(add('Lisbonne du 12 au 15 janvier').events[0]).toMatchObject({ allDay: true, start: new Date('2027-01-12T00:00').toISOString(), end: new Date('2027-01-15T23:59').toISOString() })
    expect(add('anniv de Tom samedi 22h-2h').events[0].end).toBe(new Date('2026-12-27T02:00').toISOString())
  })
  it('dépense rangée dans sa catégorie, et dans le voyage en cours', () => {
    expect(add('kebab 12 €').transactions[0]).toEqual({ id: 'a', date: today, kind: 'depense', amount: 12, label: 'Kebab', category: '🍽️ Restaurants' })
    const d = { ...emptyData(), trips: [{ id: 't', name: 'Lyon', from: '2026-12-23', to: '2026-12-26', climate: 'froid' as const, items: [] }] }
    expect(addPhrase(d, read('kebab 12 €'), today, ['a']).transactions[0].trip).toBe('t')
  })
  it('tâche d’aujourd’hui pas encore cochée, courses sans doublon', () => {
    expect(add('envoyer le rapport').tasks[0]).toMatchObject({ date: today, done: false })
    expect(add('lait, œufs, lait').shopping.map((x) => [x.id, x.name])).toEqual([['a', 'Lait'], ['b', 'Œufs']])
  })
  it('dit quand', () => {
    expect(phraseWhen(read('dîner vendredi 20h'), today)).toBe('demain à 20:00')
    expect(phraseWhen(read('Lisbonne du 12 au 15 janvier'), today)).toMatch(/^du mar\. 12 janv\. au ven\. 15 janv\.$/)
  })
})
