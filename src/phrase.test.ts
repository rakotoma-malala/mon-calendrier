import { describe, expect, it } from 'vitest'
import { emptyData } from './data'
import { addPhrase, EXAMPLES, missing, phraseWhen, readPhrase, type PhraseKind } from './phrase'
import { defaultWork, planLeave } from './work'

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

// Mardi 22 décembre 2026, midi. Des phrases comme on les tape : l'argent et les congés ne se devinent pas à moitié.
describe('une phrase et c’est noté : argent, dettes, congés, télétravail', () => {
  const noon = new Date('2026-12-22T12:00'), day = '2026-12-22'
  const at = (s: string, force?: PhraseKind) => readPhrase(s, noon, { force })!
  // « nature|titre (un bout)|jour|heure|montant » ; « ~ » : l'app demande ou prévient au lieu de noter faux
  it.each([
    ['resto 25€', 'depense|Resto|2026-12-22||25'],
    ['12,50 boulangerie', 'depense|Boulangerie|2026-12-22||12.5'],
    ['essence 60 balles', 'depense|Essence|2026-12-22||60'],
    ['rappeler maman', 'tache|Rappeler maman|2026-12-22'],
    ['appeler la banque lundi', 'tache|Appeler la banque|2026-12-28'],
    ['réu client jeudi 10h', 'tache|Réu client|2026-12-24|10:00'],
    ['télétravail demain', 'tt||2026-12-23'],
    ['congé lundi', 'conge||2026-12-28'],
    ['je dois 15€ à Sam', 'dette|moi>Sam|2026-12-22||15'],
    ['Sam me doit 20€', 'dette|Sam>moi|2026-12-22||20'],
    ['midi avec Léa demain', 'perso|Déjeuner avec Léa|2026-12-23|12:00'],
    ['salaire 2450', 'depense+|Salaire|2026-12-22||2450'],
    ['uber 14.30 hier', 'depense|Uber|2026-12-21||14.3'],
    ['regarder Dune 2', 'tache|Regarder Dune 2|2026-12-22'],
    ['demain 8h médecin puis 14h garage', '~'],
    ['Léa me doit 12€', 'dette|Léa>moi|||12'],
    ["j'ai prêté 50€ à Karim", 'dette|Karim>moi|||50'],
    ['je dois 8,50 à Tom pour le kebab', 'dette|moi>Tom|||8.5'],
    ['Maman me doit 30 balles pour les courses', 'dette|Maman>moi|||30'],
    ['rtt lundi', 'conge||2026-12-28'],
    ['congés du 4 au 8 janvier', 'conge||2027-01-04:2027-01-08'],
    ['je pose lundi et mardi', 'conge||2026-12-28:2026-12-29'],
    ['en télétravail jeudi', 'tt||2026-12-24'],
    ['TT demain et jeudi', 'tt||2026-12-23:2026-12-24'],
    ['je bosse de chez moi demain', 'tt||2026-12-23'],
    ['prime 500', 'depense+|Prime|||500'],
    ['paie 2450,50', 'depense+|Paie|||2450.5'],
    ['remboursement mutuelle 35€', 'depense+|Remboursement mutuelle|||35'],
    ["j'ai remboursé 20€ à Sam", 'depense|emboursé à Sam|||20'],
    ['8,90 ciné', 'depense|Ciné|||8.9'],
    ['macdo 14.50', 'depense|Macdo|||14.5'],
    ['pharmacie 9.90 hier', 'depense|Pharmacie|2026-12-21||9.9'],
    ['réunion 14.30 demain', 'tache|Réunion|2026-12-23|14:30'],
    ["faut que j'appelle la mutuelle", 'tache|ppelle la mutuelle'],
    ['penser à rendre les livres vendredi', 'tache|endre les livres|2026-12-25'],
    ['je dois appeler la banque', 'tache|ppeler la banque'],
    ['loyer 750€ le 5 janvier', 'depense|Loyer|2027-01-05||750'],
    ['congé lundi après-midi', 'conge||2026-12-28'],
    ['pressing 18€ demain', 'depense|Pressing|2026-12-23||18'],
    ['salle de sport 29,99', 'depense|Salle de sport|||29.99'],
    ['Sam me doit 20€ et Léa 10€', '~'],
    ['vendu ma console 120€', 'depense+|Vendu ma console|||120'],
    ['dette Sam 20€', '~'], ['il me doit 10€', '~'], ['amende 135', 'depense|Amende|||135'],
    ['coiffeur 25€ samedi 15h', 'perso|Coiffeur (25 €)|2026-12-26|15:00'], ['ciné 12€ hier 20h', 'depense|Ciné|2026-12-21||12'], ['kebab 12€ 11h', 'depense|Kebab|2026-12-22||12'], ['Léa me doit encore 5€', 'dette|Léa>moi|||5'],
    ['télétravail la semaine prochaine', 'tt||2026-12-28:2027-01-01'], ['congé la semaine prochaine', 'conge||2026-12-28:2027-01-01'], ['maman m’a remboursé 35€', 'depense+|||| 35'], ['ma paye 2300', 'depense+|Ma paye|||2300'],
    ['retour de congés mardi 9h', 'perso|Retour de congés|2026-12-29|09:00'], ['TT mercredi matin', '~'], ['courses 32,10 et essence 50€', '~'],
    ['demander un congé à Paul lundi', 'tache|emander un congé à Paul|2026-12-28'],
    ['congé de Sam lundi', 'perso|Congé de Sam|2026-12-28'],
    ['prêter mon chargeur à Karim', 'tache|Prêter mon chargeur'],
    ['avancer le dossier client demain', 'tache|Avancer le dossier client|2026-12-23'],
    ['je dois voir Sam samedi 20h', 'perso|oir Sam|2026-12-26|20:00'],
    ['amazon prime 6,99', 'depense|Amazon prime|||6.99'],
    ['paie le resto 30€', 'depense||||30'],
    ['télétravail tous les mardis', '~'],
    ['congés du 24 au 2', 'conge||2026-12-24:2027-01-02'],
    ['congé de lundi à vendredi', 'conge||2026-12-28:2027-01-01'],
    ['off lundi', 'conge||2026-12-28'],
    ['travailler à la maison vendredi', '~'],
    ['je dois 20€', '~'],
    ['on me doit 15€', '~'],
    ['Tom et Inès me doivent 40€ pour le ciné', 'dette|Tom et Inès>moi|||40'],
    ['je dois à Léa 12,50€ pour le taxi', 'dette|moi>Léa|||12.5'],
    ['prêté 10€ à maman hier', 'dette|Maman>moi|2026-12-21||10'],
    ['courses 45,30', 'depense|Courses|||45.3'],
    ['lait 1,50 L', 'courses'],
    ['2 pizzas samedi soir', 'perso|2 pizzas|2026-12-26|20:00'],
    ['resto 30 samedi', 'depense|Resto|2026-12-19||30'],
    ['kebab 12 hier', 'depense|Kebab|2026-12-21||12'],
    ['coiffeur samedi après-midi', 'perso|Coiffeur|2026-12-26|14:00'],
    ['réunion demain 14h et 16h', '~'],
    ['poser du papier peint samedi', 'tache|Poser du papier peint|2026-12-26'],
    ['soirée à la maison samedi 20h', 'perso|Soirée à la maison|2026-12-26|20:00'],
    ['facture EDF 84,20 €', 'depense|Facture EDF|||84.2'],
    ['abonnement salle 29.99', 'depense|Abonnement salle|||29.99'],
    ['voiture 12 500', '~'],
    ['salaire 2 450', 'depense+|Salaire|||2450'],
    ['anniv maman le 3 février', 'perso|Anniv maman|2027-02-03'],
    ['tt lundi, mardi et jeudi', 'tt||2026-12-24:2026-12-29'],
    ['congé le 4 et le 5 janvier', 'conge||2027-01-04:2027-01-05'],
    ['RTT demain matin', 'conge||2026-12-23'], ['je pose une demi-journée de RTT lundi matin', 'conge||2026-12-28'],
    ['RTT demain 14h', '~'], ['RTT demain soir', '~'], ['demi-journée de RTT lundi', '~'], ['RTT lundi et mardi matin', '~'], ['demi-journée de télétravail lundi', '~'], ['demi-finale lundi 20h', 'perso|Demi-finale|2026-12-28|20:00'],
    ['prime de noël 300€', 'depense+|Prime de noël|||300'],
    ['reçu 50€ de mamie', 'depense+||||50'],
    ['bosser sur le rapport à la maison demain', 'tache|rapport|2026-12-23'],
    ['prendre un rdv chez le dentiste', 'tache'],
    ['barbecue chez moi dimanche 13h', 'perso|Barbecue chez moi|2026-12-27|13:00'],
    ['Karim me doit 1 200 €', 'dette|Karim>moi|||1200'],
  ])('%s', (text, want) => {
    const p = at(text), days = p.days ?? [p.day]
    if (want === '~') return void expect(missing(p) || p.second).toBeTruthy()
    const [kind, title = '', on, time, amount] = want.split('|')
    expect(missing(p)).toBeUndefined()
    expect(p.kind + (p.income ? '+' : '')).toBe(kind)
    expect(p.kind === 'dette' ? (p.mine ? `moi>${p.who}` : `${p.who}>moi`) : p.title).toContain(p.days ? '' : title)
    if (on) expect(days.length > 1 ? `${days[0]}:${days.at(-1)}` : days[0]).toBe(on)
    if (time) expect(p.time).toBe(time)
    if (amount) expect(p.amount).toBe(+amount)
  })

  it('les exemples du champ sont tous compris', () => {
    for (const x of EXAMPLES) expect([x, missing(at(x)), at(x).second]).toEqual([x, undefined, undefined])
  })
  it('dit ce qui bloque', () => {
    expect(missing(at('congé vendredi'))).toMatch(/déjà libre/)
    expect(missing(at('congé'))).toMatch(/quel jour/)
    expect(missing(at('RTT demain 14h'))).toMatch(/le matin ou l’après-midi/)
    expect(missing(at('demi-journée de RTT lundi'))).toMatch(/quelle moitié/)
    expect(missing(at('TT mercredi matin'))).toMatch(/jours entiers/)
    expect(missing(at('je dois 20€'))).toMatch(/avec qui/)
    expect(missing(at('Sam me doit 20€ et Léa 10€'))).toMatch(/Un seul prix/)
    expect(missing(at('resto demain', 'dette'))).toMatch(/avec qui/)
  })
  it('enregistre au bon endroit', () => {
    const save = (s: string, d = emptyData()) => addPhrase(d, at(s), day, ['a'])
    expect(save('Sam me doit 20€ pour le resto').debts).toEqual([{ id: 'a', who: 'Sam', amount: 20, mine: false, what: 'Le resto', date: day }])
    expect(save('je dois 15€ à Sam')).toMatchObject({ transactions: [], events: [], debts: [{ who: 'Sam', mine: true, amount: 15 }] })
    // Même répartition RTT / congés que le formulaire, week-ends et fériés sautés
    const leave = save('congés du 24 au 2')
    expect(leave.work.days).toEqual(planLeave(defaultWork, '2026-12-24', '2027-01-02'))
    expect(Object.keys(leave.work.days)).toEqual(['2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'])
    expect(leave.events).toEqual([])
    // Une moitié de journée, matin ou après-midi ; le télétravail dit ensuite ne l'efface pas
    const half = save('RTT demain matin')
    expect(half.work.days).toEqual({ '2026-12-23': 'rtt/bureau' })
    expect(save('TT demain', half).work.days).toEqual({ '2026-12-23': 'rtt/tt' })
    expect(save('congé lundi après-midi').work.days).toEqual({ '2026-12-28': 'bureau/rtt' })
    expect(save('TT demain et jeudi').work.days).toEqual({ '2026-12-23': 'tt', '2026-12-24': 'tt' })
  })
  it('dit quand, pour un congé', () => {
    expect(phraseWhen(at('congé demain'), day)).toBe('demain')
    expect(phraseWhen(at('RTT demain matin'), day)).toBe('demain, le matin')
    expect(phraseWhen(at('congé lundi après-midi'), day)).toBe('lun. 28 déc., l’après-midi')
    expect(phraseWhen(at('congés du 4 au 8 janvier'), day)).toMatch(/^du lun\. 4 janv\. au ven\. 8 janv\.$/)
    expect(phraseWhen(at('tt lundi, mardi et jeudi'), day)).toMatch(/^jeu\. 24 déc\., lun\. 28 déc\., mar\. 29 déc\.$/)
  })
})
