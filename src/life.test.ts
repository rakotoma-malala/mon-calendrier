import { describe, expect, it } from 'vitest'
import { emptyData, normalizeData } from './data'
import { editDebt, rescale, shareOf, splitDebts, toggleSettled } from './budget/split'
import { subscriptions, yearly } from './budget/logic'
import { yearRecap, yearSeason, yearToTell } from './monthRecap'
import { askLater, knownPeople, leftThisMonth, reminders, wishDue } from './pense'
import { almostEmpty, bottlesLeft, mlOf } from './perfumes/level'
import { kindOf, nextToPredict, outcomeOf, settle, tally, verdict } from './predictions'
import { packing, refit, reuse, newItems, tripClimate, tripDays } from './trips'
import { undoOf } from './undo'
import { parseBday, parseVcards } from './vcard'
import { allKnit, countOf, expandWears, groupWears, isKnit, outfit, splitColor, swatch, warmth, wearName, wearParts } from './wardrobe'
import type { AppData, Perfume, Prediction, Recurring, SportEvent, Transaction, Trip, Wear, Wish } from './types'

const D = '2026-12-24'
const ids = () => { let n = 0; return () => `i${++n}` }

describe('garde-robe : vêtement et couleur', () => {
  it('sépare ce qui est déjà saisi', () => {
    const s = (t: string) => { const { name, color } = splitColor(t); return `${name}|${color}` }
    expect(['Hoodie gris', 'Hoodie gris chiné Nike', 'T-shirt blanc cassé', 'Jean bleu clair', 'Samba noir et blanc', 'Dunk Low Black/White', 'Chemise Bleu Marine', 'Pull vert foncé', 'Chino dark grey', 'Pantalon noir (large)', 'Robe violette', 'Sac violet'].map(s)).toEqual([
      'Hoodie|gris', 'Hoodie Nike|gris chiné', 'T-shirt|blanc cassé', 'Jean|bleu clair', 'Samba|noir et blanc', 'Dunk Low|black/white', 'Chemise|bleu marine', 'Pull|vert foncé', 'Chino|dark grey', 'Pantalon (large)|noir', 'Robe|violette', 'Sac|violet'])
  })
  it('laisse les noms propres et les noms qui ne sont qu’une couleur', () => {
    expect(['Jordan 1 Chicago', 'Casquette Red Bull', 'Tee Off-White', 'Noir', 'Veste Golden Goose'].map((x) => splitColor(x).color)).toEqual(['', '', '', '', ''])
    expect(splitColor('Casquette Red Bull noire')).toEqual({ name: 'Casquette Red Bull', color: 'noire' })
  })
  const w = (id: string, name: string, x: Partial<Wear> = {}): Wear => ({ id, name, kind: 'haut', addedAt: '2026-01-01', ...x })
  it('range par vêtement, couleurs ensemble, malgré accents, tirets et pluriels', () => {
    const l = [w('1', 'T-shirt noir'), w('2', 'Pull beige'), w('3', 'tshirt blanc', { count: 3 }), w('4', 'T-shirts bleu'), w('5', 'Chemise'), w('6', 'Hoodie', { color: 'gris' }), w('7', 'Hoodie noir')]
    expect(groupWears(l).map((g) => [g.name, g.total, g.items.map((x) => x.color)])).toEqual([
      ['Chemise', 1, ['']], ['Hoodie', 2, ['gris', 'noir']], ['Pull', 1, ['beige']], ['T-shirt', 5, ['blanc', 'bleu', 'noir']]])
    expect(groupWears([w('a', 'Jordan 11'), w('b', 'Jordan 4'), w('c', 'Jordan 1')]).map((g) => g.name)).toEqual(['Jordan 1', 'Jordan 4', 'Jordan 11'])
  })
  it('une couleur effacée à la main n’est plus devinée', () => {
    expect(wearParts({ name: 'Polo Bleu', color: '' })).toEqual({ name: 'Polo Bleu', color: '' })
    expect([wearName({ name: 'Hoodie', color: 'gris' }), wearName({ name: 'Hoodie gris' }), countOf({})]).toEqual(['Hoodie gris', 'Hoodie gris', 1])
  })
  it('plusieurs pièces d’un coup', () => {
    expect(expandWears('Samba, Dunk Low x2, Jordan 1', '')).toEqual([{ name: 'Samba', color: '' }, { name: 'Dunk Low', color: '', count: 2 }, { name: 'Jordan 1', color: '' }])
    expect(expandWears('hoodie', 'gris, noir', 2)).toEqual([{ name: 'Hoodie', color: 'gris', count: 2 }, { name: 'Hoodie', color: 'noir', count: 2 }])
    expect(expandWears('Tee blanc', '')).toEqual([{ name: 'Tee', color: 'blanc' }])
    expect(expandWears('Air Max 90', '')).toEqual([{ name: 'Air Max 90', color: '' }])
  })
  it('pastilles', () => {
    expect([swatch('noir'), swatch('bleu marine'), swatch('Chicago'), swatch('')]).toEqual(['#17181c', '#22305c', undefined, undefined])
    expect(swatch('noir/blanc')).toContain('linear-gradient')
  })
  it('sauvegarde abîmée', () => {
    const d = normalizeData({ version: 1, wears: [{ id: 'a', name: 'X', kind: 'haut', color: 3, count: -2 }, { id: 'b', name: 'Y', kind: 'haut', color: '', count: 2 }] })
    expect(d.wears.map((x) => [x.color, x.count])).toEqual([[undefined, undefined], ['', 2]])
  })

  const all = [w('hoodie', 'Hoodie gris'), w('tee', 'T-shirt noir'), w('jean', 'Jean', { kind: 'bas' }), w('short', 'Short', { kind: 'bas' }), w('samba', 'Samba blanc', { kind: 'sneakers' }), w('dunk', 'Dunk noir', { kind: 'sneakers' }), w('doudoune', 'Doudoune', { kind: 'veste' })]
  const look = (o: Parameters<typeof outfit>[3], log = {}, turn = 0) => outfit(all, log, D, o, turn).map((x) => x.w.id)
  it('tenue selon le temps', () => {
    expect(look({ max: 4 })).toEqual(['doudoune', 'hoodie', 'jean', 'dunk'])
    expect(look({ max: 29 })).toEqual(['tee', 'short', 'dunk'])
    expect(look({ max: 8, rain: true }, { '2026-12-20': 'dunk' })).toContain('dunk')
    expect([warmth({ name: 'Sweat gris' }), warmth({ name: 'Short lin' }), warmth({ name: 'Jean' })]).toEqual(['chaud', 'leger', undefined])
  })
  it('cravate et nœud papillon : seulement avec une chemise, jamais avec un short', () => {
    const acc = { kind: 'accessoire' as const }, ties = [w('cravate', 'Cravate', acc), w('noeud', 'Nœud papillon', acc)], cap = w('casquette', 'Casquette', acc)
    const tee = w('tee', 'T-shirt'), shirt = w('chemise', 'Chemise blanche'), over = w('sur', 'Surchemise'), jean = w('jean', 'Jean', { kind: 'bas' }), short = w('short', 'Bermuda', { kind: 'bas' })
    const seen = (l: Wear[]) => [...new Set([0, 1, 2, 3, 4, 5].flatMap((t) => outfit(l, {}, D, { max: 18 }, t).filter((x) => x.w.kind === 'accessoire').map((x) => x.w.id)))].sort()
    expect(seen([tee, jean, ...ties, cap])).toEqual(['casquette'])
    expect(seen([over, jean, ...ties])).toEqual([])
    expect(seen([shirt, short, ...ties, cap])).toEqual(['casquette'])
    expect(seen([shirt, jean, ...ties, cap])).toEqual(['casquette', 'cravate', 'noeud'])
  })
  describe('veste, pull, chemise', () => {
    const pull = { kind: 'pull' as const }, bas = { kind: 'bas' as const }
    const dressing = [w('manteau', 'Manteau', { kind: 'veste' }), w('blouson', 'Blouson', { kind: 'veste' }), w('pull', 'Pull', pull), w('cardigan', 'Cardigan', pull), w('tee', 'T-shirt'), w('hoodie', 'Hoodie'), w('chemise', 'Chemise'), w('deb', 'Débardeur'), w('jean', 'Jean', bas)]
    const looks = (o: Parameters<typeof outfit>[3], l = dressing) => Array.from({ length: 12 }, (_, t) => outfit(l, {}, D, o, t).map((x) => x.w))
    const has = (l: Wear[], ...ids: string[]) => ids.some((id) => l.some((x) => x.id === id))
    it('une veste ou un pull, jamais les deux, et les deux reviennent', () => {
      for (const max of [2, 10, 18]) {
        const all = looks({ max })
        expect(all.every((l) => l.filter((x) => x.kind === 'veste' || x.kind === 'pull').length === 1)).toBe(true)
        expect(new Set(all.map((l) => l.find((x) => x.kind === 'veste' || x.kind === 'pull')!.id))).toEqual(new Set(['manteau', 'blouson', 'pull', 'cardigan']))
      }
      expect(looks({ max: 2 })[0][0].kind).toBe('veste')
      expect(looks({ max: 12, rain: true }).every((l) => has(l, 'manteau', 'blouson'))).toBe(true)
      expect(looks({ max: 27 }).some((l) => has(l, 'manteau', 'blouson', 'pull', 'cardigan'))).toBe(false)
    })
    it('chemise : un débardeur dessous ; sinon, pas de débardeur s’il ne fait pas chaud', () => {
      for (const max of [2, 10, 18]) for (const l of looks({ max })) expect(has(l, 'deb')).toBe(has(l, 'chemise'))
      const hot = looks({ max: 27 })
      expect(hot.filter((l) => has(l, 'chemise')).every((l) => has(l, 'deb'))).toBe(true)
      expect(outfit(dressing.filter((x) => x.id !== 'tee' && x.id !== 'hoodie'), {}, D, { max: 18 }).find((x) => x.w.id === 'deb')?.why).toBe('sous la chemise')
      expect(looks({ max: 10 }, dressing.filter((x) => x.id !== 'deb')).some((l) => has(l, 'chemise'))).toBe(true)
    })
    it('pas de pull sur un hoodie ; un pull seul fait un haut', () => {
      expect(looks({ max: 10 }).some((l) => has(l, 'hoodie') && has(l, 'pull', 'cardigan'))).toBe(false)
      expect(looks({ max: 10 }).some((l) => has(l, 'tee') && has(l, 'pull', 'cardigan'))).toBe(true)
      expect(looks({ max: 10 }, dressing.filter((x) => x.kind !== 'haut')).every((l) => has(l, 'pull', 'cardigan') && !has(l, 'manteau', 'blouson'))).toBe(true)
      expect(looks({ max: 10 }, dressing.filter((x) => !['tee', 'chemise', 'deb'].includes(x.id))).every((l) => has(l, 'hoodie') && has(l, 'manteau', 'blouson'))).toBe(true)
    })
    it('les pulls et cardigans déjà notés rejoignent leur catégorie', () => {
      const raw = [['Pull noir', 'haut'], ['Cardigan', 'veste'], ['Hoodie', 'haut'], ['T-shirt Pull&Bear', 'haut'], ['Pull-over', 'haut'], ['Doudoune', 'veste'], ['Bracelet cardigan', 'accessoire']].map(([name, kind], i) => ({ id: `${i}`, name, kind }))
      const d = normalizeData({ version: 1, wears: [...raw, { id: 'x', name: 'Pull fin', kind: 'haut', kindFixed: true }] })
      expect(d.wears.map((x) => x.kind)).toEqual(['pull', 'pull', 'haut', 'haut', 'pull', 'veste', 'accessoire', 'haut'])
      expect(normalizeData(JSON.parse(JSON.stringify(d))).wears).toEqual(d.wears)
      expect([isKnit('Gros pull gris'), isKnit('Pullman'), allKnit('Pull, Cardigan noir'), allKnit('Pull, Jean'), allKnit('')]).toEqual([true, false, true, false, false])
    })
  })
  it('évite ce qui a été mis hier, sauf si c’est le seul', () => {
    expect(look({ max: 4 }, { '2026-12-23': 'dunk+hoodie+jean' })).toEqual(['doudoune', 'tee', 'jean', 'samba'])
    expect(look({ max: 10 }, {}, 1)[3]).toBe('samba')
  })
})

describe('pronostics', () => {
  const ev = (x: Partial<SportEvent>): SportEvent => ({ id: 'm', section: 'foot', title: 'PSG – Lyon', start: '2026-12-26T20:00:00Z', competition: 'Ligue 1', ...x })
  const psg = (score: [number, number], result?: [number, number]): Prediction => ({ id: 'm', kind: 'psg', title: 'PSG – Lyon', start: '2026-12-26T20:00:00Z', score, ...(result ? { result: { score: result } } : {}) })
  const gp = (podium: string[], result: string[]): Prediction => ({ id: 'g', kind: 'gp', title: 'GP', start: '2026-12-26T20:00:00Z', podium, result: { podium: result } })
  it('points', () => {
    expect([psg([2, 1], [2, 1]), psg([2, 1], [3, 2]), psg([2, 0], [3, 2]), psg([1, 1], [2, 1]), psg([0, 0], [2, 2])].map((p) => verdict(p)!.points)).toEqual([3, 2, 1, 0, 2])
    expect([gp(['A', 'B', 'C'], ['A', 'B', 'C']), gp(['A', 'B', 'C'], ['C', 'A', 'B']), gp(['A', 'X', 'Y'], ['A', 'B', 'C']), gp(['X', 'Y', 'Z'], ['A', 'B', 'C'])].map((p) => verdict(p)!.points)).toEqual([6, 3, 2, 0])
    expect(verdict(psg([2, 1]))).toBeUndefined()
  })
  it('expert ou mytho, à partir de 3 pronos', () => {
    expect(tally([psg([2, 1], [2, 1])]).title).toBeUndefined()
    expect(tally([1, 2, 3].map(() => psg([2, 1], [2, 1])))).toMatchObject({ points: 9, played: 3, title: 'Vrai expert' })
    expect(tally([1, 2, 3].map(() => psg([2, 1], [0, 1]))).title).toBe('Gros mytho')
  })
  it('fermé au coup d’envoi, PSG et F1 seulement', () => {
    const l = [ev({ id: 'nba', section: 'esport' }), ev({ id: 'moto', section: 'moto', tag: 'MotoGP', title: 'GP X' }), ev({}), ev({ id: 'f1', section: 'moto', tag: 'F1', title: 'GP Bahreïn', start: '2026-12-30T13:00:00Z' })]
    expect(l.map(kindOf)).toEqual([undefined, undefined, 'psg', 'gp'])
    expect(nextToPredict(l, new Date('2026-12-26T19:59:00Z'), 24)?.id).toBe('m')
    expect(nextToPredict(l, new Date('2026-12-26T20:00:00Z'), 24)).toBeUndefined()
    expect(nextToPredict(l, new Date('2026-12-26T20:00:00Z'), Infinity, 'moto')?.id).toBe('f1')
  })
  it('copie le résultat, même si le match a changé d’id, et une seule fois', () => {
    const list = [psg([2, 1])]
    expect(settle(list, [ev({})])).toBe(list)
    const done = settle(list, [ev({ id: 'autre', result: '3–1' })])
    expect(done[0].result).toEqual({ score: [3, 1] })
    expect(settle(done, [ev({ result: '0–0' })])).toBe(done)
    expect(outcomeOf(ev({ result: 'P1 X', podium: ['A', 'B'] }), 'gp')).toBeUndefined()
  })
})

describe('dépense partagée', () => {
  const t: Transaction = { id: 't', date: D, kind: 'depense', amount: 60, label: 'Resto', category: '🍽️ Restos' }
  it('parts égales, moi compris', () => {
    expect([shareOf(60, 1), shareOf(10, 2)]).toEqual([30, 3.33])
    expect(splitDebts(t, ['Sam', 'Léa'], ids())).toMatchObject([{ who: 'Sam', amount: 20, mine: false, what: 'Resto', txId: 't' }, { who: 'Léa', amount: 20 }])
  })
  it('montant corrigé : les parts pas encore remboursées suivent', () => {
    const debts = [{ id: 'a', who: 'Sam', amount: 30, mine: false, date: D, txId: 't' }, { id: 'b', who: 'Léa', amount: 30, mine: false, date: D, txId: 't', settledAt: D }]
    expect(rescale(debts, t, { ...t, amount: 90 }).map((x) => x.amount)).toEqual([45, 30])
    expect(rescale(debts, undefined, t)).toBe(debts)
  })
  it('remboursé : revient dans les revenus, et ressort si décoché', () => {
    const d: AppData = { ...emptyData(), transactions: [t], debts: splitDebts(t, ['Sam'], () => 'x') }
    const paid = toggleSettled(d, 'x', '2026-12-28')
    expect(paid.transactions[1]).toMatchObject({ id: 'remb-x', kind: 'revenu', amount: 30, label: 'Sam, Resto', category: '🔁 Remboursement', date: '2026-12-28' })
    expect(editDebt(paid, { ...paid.debts[0], amount: 25 }).transactions[1].amount).toBe(25)
    expect(toggleSettled(paid, 'x', '2026-12-29')).toMatchObject({ transactions: [t], debts: [{ settledAt: undefined }] })
    expect(undoOf(d, paid)(paid)).toMatchObject({ debts: d.debts, transactions: [t] })
  })
  it('une dette ordinaire ne touche pas au budget', () => {
    const d: AppData = { ...emptyData(), debts: [{ id: 'x', who: 'Sam', amount: 5, mine: false, date: D }] }
    expect(toggleSettled(d, 'x', D).transactions).toEqual([])
  })
})

describe('contacts iPhone', () => {
  it('formats de date', () => {
    const p = (s: string) => { const b = parseBday(s, D); return b && [b.day.slice(5), b.born] }
    expect(['1998-01-02', '19980102', '--01-02', '--0102', '1604-05-09', '1998-01-02T00:00:00Z', 'bof'].map(p)).toEqual([['01-02', 1998], ['01-02', 1998], ['01-02', undefined], ['01-02', undefined], ['05-09', undefined], ['01-02', 1998], undefined])
  })
  it('ne garde que prénom et date', () => {
    const v = ['BEGIN:VCARD', 'VERSION:3.0', 'N:Martin;Léa;;;', 'FN:Léa Martin', 'TEL:0600000000', 'BDAY;VALUE=date:1998-01-02', 'END:VCARD',
      'BEGIN:VCARD', 'N:Diallo;Léa;;;', 'FN:Léa Diallo', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-05-09', 'END:VCARD',
      'BEGIN:VCARD', 'N:;;;;', 'FN:Tonton Ma', ' rc', 'item1.BDAY:20000229', 'END:VCARD', 'BEGIN:VCARD', 'N:X;Sans date;;;', 'END:VCARD'].join('\r\n')
    expect(parseVcards(v, D).map((x) => [x.who, x.birth.day.slice(5), x.birth.born])).toEqual([['Léa D.', '05-09', undefined], ['Léa M.', '01-02', 1998], ['Tonton Marc', '02-29', 2000]])
  })
})

describe('valise', () => {
  const t: Trip = { id: 't', name: 'Lyon', from: '2026-12-26', to: '2026-12-28', climate: 'froid', items: [] }
  it('suit les jours et le temps', () => {
    expect(tripDays(t)).toBe(3)
    expect(packing({ days: 3, climate: 'froid', rain: true })).toEqual(expect.arrayContaining(['3 sous-vêtements', '2 pulls', 'Pantalon', 'Manteau', 'Parapluie ou k-way', 'Pyjama']))
    expect(packing({ days: 1, climate: 'chaud' })).toEqual(expect.arrayContaining(['T-shirt', 'Maillot de bain']))
    expect(packing({ days: 1, climate: 'chaud' })).not.toContain('Pyjama')
    expect(packing({ days: 20, climate: 'doux' })).toContain('8 t-shirts')
  })
  it('changer les dates garde ce qui est coché, ajouté ou retiré à la main', () => {
    const items = newItems(t, ids()).filter((x) => x.name !== 'Écharpe').map((x) => (x.name === 'Chargeur' ? { ...x, done: true } : x))
    const before = { ...t, items: [...items, { id: 'plus', name: 'Cadeau de Léa' }] }
    const next = refit({ ...before, to: '2026-12-30' }, before, ids()).map((x) => x.name)
    expect(next).toEqual(expect.arrayContaining(['Chargeur', 'Cadeau de Léa', '5 sous-vêtements']))
    expect(next).not.toContain('Écharpe')
    expect(next).not.toContain('3 sous-vêtements')
    expect(new Set(next).size).toBe(next.length)
  })
  it('refaire : ta liste, décochée, quantités recalées', () => {
    const old = { ...t, items: [{ id: 'a', name: '3 sous-vêtements', done: true }, { id: 'b', name: 'Switch', done: true }] }
    expect(reuse(old, 5, ids())).toEqual([{ id: 'i1', name: '5 sous-vêtements' }, { id: 'i2', name: 'Switch' }])
  })
  it('météo sur place', () => {
    const w = { now: { temp: 5, code: 0, night: false }, hours: [], days: [{ day: '2026-12-25', code: 0, min: 0, max: 30, rain: 0 }, { day: '2026-12-26', code: 61, min: 2, max: 8, rain: 80 }] }
    expect(tripClimate(w, t)).toEqual({ climate: 'froid', rain: true, max: 8, days: 1 })
    expect(tripClimate(w, { from: '2027-02-01', to: '2027-02-03' })).toBeUndefined()
  })
})

describe('envies d’achat', () => {
  const wish: Wish = { id: 'w', name: 'Casque', price: 220, addedAt: '2026-12-10', askAt: '2026-12-24' }
  it('question 2 semaines plus tard, avec ce qu’il reste', () => {
    expect(askLater('2026-12-10')).toBe(D)
    expect([wishDue(wish, '2026-12-23'), wishDue(wish, D), wishDue({ ...wish, decided: 'non' }, D)]).toEqual([false, true, false])
    const d: AppData = { ...emptyData(), wishes: [wish], transactions: [{ id: 'a', date: '2026-12-01', kind: 'revenu', amount: 1000, label: 'Salaire', category: '💼 Salaire' }, { id: 'b', date: '2026-12-02', kind: 'depense', amount: 400, label: 'Loyer', category: 'x' }] }
    expect(leftThisMonth(d, D)).toBe(600)
    expect(reminders(d, D)).toMatchObject([{ kind: 'envies', title: '💭 Casque, toujours envie ?', detail: expect.stringContaining('600,00') }])
    expect(reminders({ ...d, wishes: [{ ...wish, askAt: '2026-12-25' }] }, D)).toEqual([])
  })
  it('valise pas finie, 3 jours avant le départ', () => {
    const trip: Trip = { id: 't', name: 'Lyon', from: '2026-12-26', to: '2026-12-28', climate: 'froid', items: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B', done: true }] }
    const r = (day: string, items = trip.items) => reminders({ ...emptyData(), trips: [{ ...trip, items }] }, day).map((x) => `${x.title} / ${x.detail}`)
    expect(r(D)).toEqual(['🧳 Lyon dans 2 jours / Encore 1 chose à mettre dans la valise'])
    expect([r('2026-12-22'), r('2026-12-27'), r(D, [{ id: 'a', name: 'A', done: true }])]).toEqual([[], [], []])
  })
})

describe('abonnements à l’année', () => {
  const r = (x: Partial<Recurring>): Recurring => ({ id: 'r', kind: 'depense', label: 'Netflix', amount: 12.99, category: '📱 Abonnements', frequency: 'mensuel', start: '2026-01-01', ...x })
  it('toutes les fréquences', () => {
    expect([r({}), r({ frequency: 'hebdo', amount: 5 }), r({ frequency: 'annuel', amount: 49 }), r({ frequency: 'dates', amount: 30, dates: ['2026-01-01', '2027-01-01', '2027-06-01', '2028-01-01'] })].map((x) => Math.round(yearly(x, D) * 100) / 100)).toEqual([155.88, 260, 49, 60])
  })
  it('en cours seulement', () => {
    expect(subscriptions([r({}), r({ id: 'fini', end: '2026-06-01' }), r({ id: 'loyer', category: '🏠 Logement' }), r({ id: 'cher', amount: 60 })], D).map((x) => x.r.id)).toEqual(['cher', 'r'])
  })
})

describe('flacons', () => {
  const p = (id: string, x: Partial<Perfume> = {}): Perfume => ({ id, name: id, brand: '', list: 'collection', notes: { top: '', heart: '', base: '' }, seasons: [], moments: [], addedAt: '2026-01-01', ...x })
  it('taille lue', () => expect(['100 ml', '50mL', 'décant 7,5 ml', 'échantillon', '30', undefined].map(mlOf)).toEqual([100, 50, 7.5, 2, 30, undefined]))
  it('estimation, recalée par le niveau noté', () => {
    const log = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, 'a+b']))
    const l = bottlesLeft([p('a', { size: '10 ml' }), p('b', { size: '100 ml', level: { part: 0.5, at: '2026-12-05' } }), p('c', { size: '50 ml' }), p('d')], log)
    expect(l.map((x) => [x.p.id, x.part, x.days])).toEqual([['a', 0.5, 10], ['b', 0.475, 95]])
    expect(l.map(almostEmpty)).toEqual([true, false])
  })
})

describe('bilan de l’année', () => {
  it('raconte ce qui est noté, et rien d’autre', () => {
    const tx = (id: string, date: string, amount: number, category = '🍽️ Restos'): Transaction => ({ id, date, kind: 'depense', amount, label: id, category })
    const d: AppData = {
      ...emptyData(), transactions: [tx('a', '2026-10-02', 100), tx('b', '2026-11-02', 300, '👕 Shopping'), tx('c', '2025-11-02', 900)],
      wears: [{ id: 's', name: 'Samba', color: 'noir', kind: 'sneakers', addedAt: '2026-01-01' }, { id: 'h', name: 'Hoodie gris', kind: 'haut', addedAt: '2026-01-01' }],
      wearLog: { '2026-11-01': 's+h', '2026-11-02': 's', '2025-11-02': 'h' }, medias: [{ id: 'm', kind: 'film', title: 'Dune', status: 'termine', finishedAt: '2026-03-01', rating: 5, addedAt: '2026-01-01' } as AppData['medias'][number]],
    }
    const r = yearRecap(d, [], 2026, D, { 2026: { v: 37, n: 10, d: 8, gf: 131, ga: 55 } })
    expect(r).toMatchObject({ shoes: { name: 'Samba noir', days: 2 }, piece: { name: 'Hoodie gris', days: 1 }, medias: { films: 1 }, psg: { v: 37 }, money: { spent: 400, months: 2, worst: { month: '2026-11', spent: 300 }, top: { name: '👕 Shopping', total: 300 } } })
    expect(yearRecap(emptyData(), [], 2026, D)).toMatchObject({ shoes: undefined, money: undefined, psg: undefined, pronos: undefined, perfume: undefined })
  })
  it('décembre et début janvier', () => {
    expect([yearToTell('2026-12-24'), yearToTell('2027-01-05'), yearToTell('2027-02-01')]).toEqual([2026, 2026, 2027])
    expect(['2026-12-19', '2026-12-20', '2027-01-10', '2027-01-11'].map(yearSeason)).toEqual([false, true, true, false])
  })
})

it('prénoms proposés sans doublon', () => {
  expect(knownPeople({ debts: [{ id: '1', who: 'Sam', amount: 1, mine: true, date: D }, { id: '2', who: 'Léa', amount: 1, mine: true, date: D }], gifts: [{ id: 'g', who: 'lea', idea: 'x', addedAt: D }], events: [] }, D)).toEqual(['Léa', 'Sam'])
})
it('sauvegarde d’avant : nouvelles listes vides, lignes abîmées réparées', () => {
  expect(normalizeData({ version: 1 })).toMatchObject({ wishes: [], trips: [], dishes: [], predictions: [] })
  const d = normalizeData({ version: 1, trips: [{ id: 't', from: '2026-12-26', to: '2026-01-01', climate: 'lune', items: null }], dishes: [{ id: 'x', items: ['a', 3] }], predictions: [{ id: 'p', kind: 'psg', start: 'x' }, { id: 'q', kind: 'gp', start: '2026-01-01T00:00:00Z', podium: ['A', 'B', 'C'] }] })
  expect(d).toMatchObject({ trips: [{ to: '2026-12-26', climate: 'doux', items: [] }], dishes: [{ items: ['a'] }], predictions: [{ id: 'q' }] })
})
