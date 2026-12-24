import { countdown } from './pages/home/shared'
import { describe, expect, it } from 'vitest'
import { guessCategory, monthSummary, occurrences } from './budget/logic'
import { buildAgenda } from './agenda'
import type { Recurring, Transaction } from './types'

const rec = (p: Partial<Recurring>): Recurring => ({ id: 'r', kind: 'depense', label: 'x', amount: 10, category: 'c', frequency: 'mensuel', start: '2026-01-31', ...p })

describe('budget : échéances', () => {
  it('mensuel le 31 : borné au dernier jour du mois, et passage d’année sans mois 13/14', () => {
    const o = occurrences(rec({ start: '2026-11-30' }), '2027-03-31')
    expect(o).toEqual(['2026-11-30', '2026-12-30', '2027-01-30', '2027-02-28', '2027-03-30'])
    const o31 = occurrences(rec({ start: '2026-01-31' }), '2026-04-30')
    expect(o31).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
  })

  it('dernier jour ouvré : jamais un samedi ou un dimanche', () => {
    const o = occurrences(rec({ start: '2026-01-01', rule: 'dernier-ouvre' }), '2026-12-31')
    expect(o).toHaveLength(12)
    for (const d of o) expect([0, 6]).not.toContain(new Date(`${d}T12:00`).getDay())
    expect(o).toContain('2026-05-29') // le 31 mai 2026 est un dimanche
  })

  it('dates personnalisées : triées, sans doublon, bornées', () => {
    const o = occurrences(rec({ frequency: 'dates', dates: ['2026-03-10', '2026-01-05', '2026-03-10', '2027-01-01'] }), '2026-12-31')
    expect(o).toEqual(['2026-01-05', '2026-03-10'])
  })
})

describe('agenda', () => {
  const weekend = { id: 'w', section: 'sorties' as const, title: 'Week-end Lyon', allDay: true,
    start: new Date('2026-12-19T00:00').toISOString(), end: new Date('2026-12-21T23:59').toISOString() }
  const cine = { id: 'c', section: 'sorties' as const, title: 'Ciné', start: new Date('2026-12-20T14:00').toISOString(), end: new Date('2026-12-20T17:30').toISOString() }
  const agenda = buildAgenda({
    events: [weekend, cine],
    budget: { transactions: [], recurrings: [rec({ start: '2026-12-20', label: 'Loyer' })], today: '2026-12-15', until: '2027-01-31' },
  })

  it('un événement sur plusieurs jours apparaît chaque jour, en journée entière', () => {
    expect(['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'].map((k) => agenda.day(k).allDay.some((i) => i.id === 'w')))
      .toEqual([false, true, true, true, false])
  })

  it('un jour regroupe journée entière (événements + budget) et horaires', () => {
    const d = agenda.day('2026-12-20')
    expect(d.timed.map((i) => i.title)).toEqual(['Ciné'])
    expect(d.allDay.map((i) => i.section).sort()).toEqual(['budget', 'sorties'])
  })

  it('la semaine (Fil) inclut un week-end commencé avant le premier jour', () => {
    expect(agenda.days('2026-12-20', 2).map((d) => d.key)).toEqual(['2026-12-20', '2026-12-21'])
  })

  it('terminé = après la fin, pas après le début', () => {
    const now = new Date('2026-12-20T12:00')
    expect(agenda.isOver(agenda.items.find((i) => i.id === 'w')!, now)).toBe(false)
    expect(agenda.upcoming(now).map((i) => i.id)).toContain('c')
  })
})

describe('budget : résumé du mois', () => {
  const tx = (id: string, date: string, label: string, amount: number, p: Partial<Transaction> = {}): Transaction =>
    ({ id, date, kind: 'depense', amount, label, category: '🛒 Courses', ...p })
  const txs = [
    tx('a', '2026-12-02', 'Carrefour', 30), tx('b', '2026-12-08', 'carrefour ', 22.5), tx('c', '2026-12-10', 'Lidl', 15),
    tx('s', '2026-12-01', 'Salaire', 2000, { kind: 'revenu', category: '💼 Salaire' }),
    tx('f', '2026-12-24', 'Cadeaux', 100, { category: '🎁 Cadeaux' }), // daté dans le futur → prévu
    tx('i', '2026-12-05', 'Annulé', 999, { ignored: true }),
    tx('n', '2027-01-03', 'Hors mois', 50),
  ]
  const recs = [rec({ id: 'loyer', label: 'Loyer', amount: 800, start: '2026-01-20', category: '🏠 Logement' })]
  const m = monthSummary('2026-12', txs, recs, '2026-12-15')

  it('réel jusqu’à aujourd’hui, prévu = futur daté + échéances à venir, solde de fin de mois', () => {
    expect([m.revenus, m.depenses]).toEqual([2000, 67.5])
    expect(m.depPrevu).toBe(100 + 800)
    expect(m.soldeFin).toBe(2000 - 67.5 - 900)
  })

  it('catégories réelles avec les lignes de même nom regroupées', () => {
    expect(m.categories.map((c) => [c.name, c.total])).toEqual([['🛒 Courses', 67.5]])
    expect(m.categories[0].groups.map((g) => [g.label, g.items.length, g.total])).toEqual([['carrefour ', 2, 52.5], ['Lidl', 1, 15]])
  })
})

describe('agenda : sorties ciné', () => {
  it('les range à part du reste de la journée', () => {
    const a = buildAgenda({ sports: [
      { id: 'allocine-2026-12-16-film', section: 'cinema', title: 'Film', tag: 'Cinéma', start: '2026-12-16T10:00' },
      { id: 'psg-1', section: 'foot', title: 'PSG', start: '2026-12-16T21:00' },
    ] as never })
    const d = a.day('2026-12-16')
    expect(d.cinema.map((i) => i.title)).toEqual(['Film'])
    expect(d.timed.map((i) => i.title)).toEqual(['PSG'])
    expect(d.all).toHaveLength(2)
  })
})

describe('budget : catégorie devinée', () => {
  it('mots-clés, accents et majuscules ignorés', () => {
    expect(guessCategory('Kebab', 'depense', [])).toBe('🍽️ Restaurants')
    expect(guessCategory('Courses Carrefour', 'depense', [])).toBe('🛒 Courses')
    expect(guessCategory('Navigo décembre', 'depense', [])).toBe('🚗 Transport')
    expect(guessCategory('Uber Eats', 'depense', [])).toBe('🍽️ Restaurants')
    expect(guessCategory('Salaire décembre', 'revenu', [])).toBe('💼 Salaire')
    expect(guessCategory('truc', 'depense', [])).toBeNull()
  })
  it('ton dernier choix pour le même nom passe avant les mots-clés', () => {
    const h = [{ label: 'kebab', kind: 'depense' as const, category: '🎉 Sorties' }]
    expect(guessCategory('Kébab ', 'depense', h)).toBe('🎉 Sorties')
  })
})

describe('agenda : événement perso sur plusieurs jours', () => {
  it('le dernier jour, il est dans la frise de minuit à sa fin ; le premier jour, à son heure', async () => {
    const { buildAgenda } = await import('./agenda')
    const ag = buildAgenda({ events: [{ id: 'st', section: 'sorties', title: 'Journée Strasbourg', start: '2026-12-22T08:00', end: '2026-12-23T18:00' }] })
    const last = ag.day('2026-12-23')
    expect(last.allDay).toEqual([])
    expect(last.events[0]).toMatchObject({ id: 'st', start: '2026-12-23T00:00', end: '2026-12-23T18:00', detail: 'jusqu\'à 18:00' })
    expect(ag.day('2026-12-22').events[0]).toMatchObject({ start: '2026-12-22T08:00' })
  })
})

describe('affichage des durées', () => {
  const agenda = (start: string, end: string) => buildAgenda({ events: [{ id: 'e', section: 'sorties', title: 'Dîner', start: new Date(start).toISOString(), end: new Date(end).toISOString() }] })
  it('une fin à minuit pile reste le même jour', () => {
    const a = agenda('2026-12-24T20:30', '2026-12-25T00:00')
    expect(a.day('2026-12-24').events[0].detail).toBe('20:30 → 00:00')
    expect(a.day('2026-12-25').all).toEqual([])
  })
  it('une fin après minuit occupe aussi le lendemain', () => {
    expect(agenda('2026-12-24T20:30', '2026-12-25T01:00').day('2026-12-25').all).toHaveLength(1)
  })
  it('compte à rebours : minutes, heures, puis jours', () => {
    const now = new Date('2026-12-24T15:20')
    expect(countdown(new Date('2026-12-24T15:45'), now)).toBe('25 min')
    expect(countdown(new Date('2026-12-24T18:00'), now)).toBe('2h40')
    expect(countdown(new Date('2026-12-25T00:30'), now)).toBe('9h10')
    expect(countdown(new Date('2026-12-27T15:00'), now)).toBe('J-3')
  })
})
