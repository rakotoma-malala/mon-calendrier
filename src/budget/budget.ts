import { useEffect } from 'react'
import { uid, useStore } from '../store'
import { today } from '../dates'
import { useToday } from '../clock'
import type { Recurring, Transaction } from '../types'
import { materialize } from './logic'

// ---------------------------------------------------------------------------
// Budget : seul endroit qui modifie `transactions` / `recurrings` et porte leurs règles.
// ---------------------------------------------------------------------------

export interface Ledger { transactions: Transaction[]; recurrings: Recurring[] }

const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x])

export const budgetOps = {
  saveTx: (l: Ledger, t: Transaction): Ledger => ({ ...l, transactions: upsert(l.transactions, t) }),
  /** Une échéance récurrente supprimée est gardée « ignorée » pour ne pas être recréée */
  deleteTx: (l: Ledger, id: string): Ledger => {
    const t = l.transactions.find((x) => x.id === id)
    if (!t) return l
    return { ...l, transactions: t.recurringId ? l.transactions.map((x) => (x.id === id ? { ...x, ignored: true } : x)) : l.transactions.filter((x) => x.id !== id) }
  },
  saveRec: (l: Ledger, r: Recurring): Ledger => ({ ...l, recurrings: upsert(l.recurrings, r) }),
  /** Arrêter une récurrence : l'historique déjà créé reste, détaché */
  deleteRec: (l: Ledger, id: string): Ledger => ({
    recurrings: l.recurrings.filter((x) => x.id !== id),
    transactions: l.transactions.map((x) => (x.recurringId === id ? { ...x, recurringId: undefined } : x)),
  }),
  /** Les échéances arrivées deviennent de vraies lignes (une fois chacune) */
  catchUp: (l: Ledger, todayKey: string, makeId: () => string = uid): Ledger => {
    const added = materialize(l.recurrings, l.transactions, todayKey, makeId)
    return added.length ? { ...l, transactions: [...l.transactions, ...added] } : l
  },
}

export function useBudget() {
  const { data, update } = useStore()
  const run = (fn: (l: Ledger) => Ledger, undoLabel?: string) => update((d) => {
    const l = fn({ transactions: d.transactions ?? [], recurrings: d.recurrings ?? [] })
    return { ...d, transactions: l.transactions, recurrings: l.recurrings }
  }, undoLabel)
  return {
    transactions: data.transactions ?? [],
    recurrings: data.recurrings ?? [],
    saveTx: (t: Transaction) => run((l) => budgetOps.saveTx(l, t)),
    deleteTx: (id: string) => run((l) => budgetOps.deleteTx(l, id), 'Ligne supprimée'),
    saveRec: (r: Recurring) => run((l) => budgetOps.saveRec(l, r)),
    deleteRec: (id: string) => run((l) => budgetOps.deleteRec(l, id), 'Récurrence arrêtée'),
    limits: data.limits,
    /** Plafond mensuel d'une catégorie (0 = l'enlever) */
    setLimit: (category: string, amount: number) => update((d) => { const { [category]: _, ...rest } = d.limits; return { ...d, limits: amount > 0 ? { ...rest, [category]: amount } : rest } }),
    catchUp: () => run((l) => budgetOps.catchUp(l, today())),
  }
}

/** À l'ouverture de l'app (quelle que soit la page), à chaque changement de jour et de récurrence */
export function BudgetUpkeep() {
  const { recurrings, catchUp } = useBudget()
  const day = useToday()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { catchUp() }, [recurrings, day])
  return null
}
