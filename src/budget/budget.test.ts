import { describe, expect, it } from 'vitest'
import { budgetOps, type Ledger } from './budget'
import type { Recurring, Transaction } from '../types'

const tx = (p: Partial<Transaction>): Transaction => ({ id: 't', date: '2026-12-01', kind: 'depense', amount: 10, label: 'X', category: '📦 Autre', ...p })
const rec: Recurring = { id: 'r', kind: 'depense', label: 'Loyer', amount: 800, category: '🏠 Logement', frequency: 'mensuel', start: '2026-10-05' }

describe('budget : règles d’écriture', () => {
  it('ajoute puis modifie la même ligne', () => {
    let l: Ledger = { transactions: [], recurrings: [] }
    l = budgetOps.saveTx(l, tx({ id: 'a' }))
    l = budgetOps.saveTx(l, tx({ id: 'a', amount: 20 }))
    expect(l.transactions).toEqual([tx({ id: 'a', amount: 20 })])
  })
  it('échéance récurrente supprimée : gardée ignorée et pas recréée', () => {
    let l: Ledger = budgetOps.catchUp({ transactions: [], recurrings: [rec] }, '2026-12-16', (() => { let n = 0; return () => `m${++n}` })())
    const n = l.transactions.length
    expect(n).toBeGreaterThan(0)
    const first = l.transactions[0]
    l = budgetOps.deleteTx(l, first.id)
    expect(l.transactions.find((t) => t.id === first.id)?.ignored).toBe(true)
    l = budgetOps.catchUp(l, '2026-12-16', () => 'new')
    expect(l.transactions).toHaveLength(n)
  })
  it('dépense simple supprimée : disparaît', () => {
    const l = budgetOps.deleteTx({ transactions: [tx({ id: 'a' })], recurrings: [] }, 'a')
    expect(l.transactions).toEqual([])
  })
  it('récurrence arrêtée : historique gardé, détaché', () => {
    let l: Ledger = budgetOps.catchUp({ transactions: [], recurrings: [rec] }, '2026-12-16', () => 'x')
    l = budgetOps.deleteRec(l, 'r')
    expect(l.recurrings).toEqual([])
    expect(l.transactions.length).toBeGreaterThan(0)
    expect(l.transactions.every((t) => !t.recurringId)).toBe(true)
  })
})
