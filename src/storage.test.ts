import { describe, expect, it } from 'vitest'
import { emptyData, normalizeData } from './data'
import { isDay } from './valid'
import { buildAgenda } from './agenda'
import { COPY, dataStorage, KEY } from './storage'
import { undoOf } from './undo'
import { searchAll } from './search'
import { canReload } from './pwaUpdate'
import type { AppData } from './types'

/** localStorage en mémoire, avec une place limitée (en caractères) */
function box(limit = Infinity, init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init))
  return {
    m,
    get length() { return m.size },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => {
      const used = [...m].reduce((n, [a, b]) => n + (a === k ? 0 : b.length), 0)
      if (used + v.length > limit) throw new Error('QuotaExceededError')
      m.set(k, v)
    },
  }
}
const withTask = (text: string): AppData => ({ ...emptyData(), tasks: [{ id: text, date: '2026-12-01', text, done: false }] })

describe('stockage des données perso', () => {
  it('garde une copie par jour, les 3 dernières', () => {
    const b = box()
    let day = ''
    const s = dataStorage(b, () => day)
    for (day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) { s.load(); s.save(withTask(day)) }
    // La copie d'un jour = l'état AVANT les changements de ce jour (le 1er jour, il n'y avait rien à copier)
    expect(s.copies()).toEqual(['2026-12-04', '2026-12-03', '2026-12-02'])
    expect(s.readCopy('2026-12-04').tasks[0].text).toBe('2026-12-03')
  })
  it('données illisibles : mises de côté, et reprise sur la dernière copie valable', () => {
    const b = box(Infinity, { [KEY]: '{"version":1,"ev', [`${COPY}2026-12-02`]: '{cassé', [`${COPY}2026-12-01`]: JSON.stringify(withTask('ok')) })
    const r = dataStorage(b, () => '2026-12-03').load()
    expect(r.recovered).toBe('2026-12-01')
    expect(r.data.tasks[0].text).toBe('ok')
    expect(b.m.get('mon-calendrier:illisible')).toBe('{"version":1,"ev')
  })
  it('aucune donnée : départ à vide, sans alerte', () => {
    expect(dataStorage(box()).load().recovered).toBeUndefined()
  })
  it('stockage plein : sacrifie les vieilles copies, puis signale l’échec sans planter', () => {
    const data = withTask('x'), n = JSON.stringify(data).length
    const b = box(n + 10, { [`${COPY}2026-12-01`]: 'a'.repeat(n) })
    expect(dataStorage(b).save(data)).toBe(true)
    expect(b.m.has(`${COPY}2026-12-01`)).toBe(false)
    expect(dataStorage(box(5)).save(data)).toBe(false)
  })
})

describe('remise au propre des données', () => {
  it('répare les dates et heures invalides au lieu de faire planter l’agenda', () => {
    const d = normalizeData({
      version: 1, events: [{ id: 'e', section: 'sorties', title: 'x', start: 'nope', end: '' }], tasks: [{ id: 't', date: '', text: 'x', done: false, start: '' }],
      transactions: [{ id: 'd', date: '', kind: 'depense', amount: 5, label: 'x', category: 'c' }], recurrings: [{ id: 'r', kind: 'depense', label: 'l', amount: 1, category: 'c', frequency: 'mensuel', start: '' }],
      work: { start: '', end: '18:00' },
    }, '2026-12-24')
    expect([d.tasks[0].date, d.transactions[0].date, d.recurrings[0].start]).toEqual(['2026-12-24', '2026-12-24', '2026-12-24'])
    expect(d.work.start).toBe('09:00')
    const a = buildAgenda({ ...d, budget: { transactions: d.transactions, recurrings: d.recurrings, today: '2026-12-24', until: '2027-01-31' } })
    expect(a.day('2026-12-24').all).toHaveLength(4)
  })
  it('refuse un fichier qui n’est pas une sauvegarde, garde les champs inconnus', () => {
    expect(() => normalizeData({ hello: 1 })).toThrow()
    expect(() => normalizeData([])).toThrow()
    expect(normalizeData({ version: 1, share: { id: 'a', owner: 'b' } }).share).toEqual({ id: 'a', owner: 'b' })
  })
  it('isDay', () => {
    expect([isDay('2026-02-28'), isDay('2026-02-30'), isDay(''), isDay(undefined)]).toEqual([true, false, false, false])
  })
})

describe('annuler une suppression', () => {
  it('remet la ligne à sa place sans perdre ce qui a été fait depuis', () => {
    const t = (id: string) => ({ id, date: '2026-12-01', text: id, done: false })
    const before = { ...emptyData(), tasks: [t('a'), t('b'), t('c')] }
    const after = { ...before, tasks: [t('a'), t('c')].map((x) => before.tasks.find((y) => y.id === x.id)!) }
    const later = { ...after, tasks: [...after.tasks, t('d')] }
    expect(undoOf(before, after)(later).tasks.map((x) => x.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('échéance récurrente « ignorée » : redevient visible', () => {
    const tx = { id: 'x', date: '2026-12-01', kind: 'depense' as const, amount: 1, label: 'l', category: 'c', recurringId: 'r' }
    const before = { ...emptyData(), transactions: [tx] }
    const after = { ...before, transactions: [{ ...tx, ignored: true }] }
    expect(undoOf(before, after)(after).transactions[0].ignored).toBeUndefined()
  })
})

describe('recherche', () => {
  const d: AppData = {
    ...emptyData(),
    events: [{ id: '1', section: 'sorties', title: 'Dîner chez Léa', start: '2026-12-20T19:00:00Z' }, { id: '2', section: 'sorties', title: 'Brunch', note: 'avec Léa', start: '2026-12-24T10:00:00Z' }],
    perfumes: [{ id: 'p', name: 'Ombre Nomade', brand: 'Louis Vuitton', list: 'collection', notes: { top: '', heart: '', base: 'Oud, encens' }, seasons: [], moments: [], addedAt: '' }],
  }
  const ids = (q: string) => searchAll(d, [], q, new Date('2026-12-24')).map((x) => x.id)
  it('ignore accents et majuscules, titre avant le détail, tous les mots exigés', () => {
    expect(ids('LEA')).toEqual(['1', '2'])
    expect(ids('diner lea')).toEqual(['1'])
    expect(ids('encens')).toEqual(['p'])
    expect(ids('l')).toEqual([])
  })
})

it('mise à jour de l’app : jamais pendant une saisie', () => {
  expect(canReload({ sheet: false, field: false, sinceInput: Infinity })).toBe(true)
  for (const s of [{ sheet: true, field: false, sinceInput: Infinity }, { sheet: false, field: true, sinceInput: Infinity }, { sheet: false, field: false, sinceInput: 5000 }]) expect(canReload(s)).toBe(false)
})
