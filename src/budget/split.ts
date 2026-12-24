// ---------------------------------------------------------------------------
// Dépense partagée : la part de chacun devient une ligne « Qui doit quoi » liée à la dépense. Remboursée, elle
// revient dans le budget en « Remboursement ». Règles pures, testées.
// ---------------------------------------------------------------------------
import type { AppData, Debt, Transaction } from '../types'

const cents = (n: number) => Math.round(n * 100) / 100
/** Part de chacun, toi compris */
export const shareOf = (amount: number, others: number) => cents(amount / (others + 1))

export const splitDebts = (t: Transaction, people: string[], makeId: () => string): Debt[] =>
  people.map((who) => ({ id: makeId(), who, amount: shareOf(t.amount, people.length), mine: false, what: t.label, date: t.date, txId: t.id }))

/** Montant de la dépense corrigé : les parts pas encore remboursées suivent */
export const rescale = (debts: Debt[], before: Transaction | undefined, after: Transaction): Debt[] =>
  !before?.amount || before.amount === after.amount ? debts
    : debts.map((d) => (d.txId === after.id && !d.settledAt ? { ...d, amount: cents((d.amount * after.amount) / before.amount) } : d))

const refundId = (debtId: string) => `remb-${debtId}`
/** Coche ou décoche « remboursé » ; une part de dépense partagée entre (ou ressort) du budget */
export function toggleSettled(d: AppData, id: string, day: string): AppData {
  const x = d.debts.find((y) => y.id === id)
  if (!x) return d
  const settle = !x.settledAt, rid = refundId(id), rest = d.transactions.filter((t) => t.id !== rid)
  return {
    ...d, debts: d.debts.map((y) => (y.id === id ? { ...y, settledAt: settle ? day : undefined } : y)),
    transactions: x.txId && settle ? [...rest, { id: rid, date: day, kind: 'revenu', amount: x.amount, label: [x.who, x.what].filter(Boolean).join(', '), category: '🔁 Remboursement' }] : rest.length === d.transactions.length ? d.transactions : rest,
  }
}

/** Fiche modifiée : un remboursement déjà compté dans le budget suit le nouveau montant */
export const editDebt = (d: AppData, x: Debt): AppData => ({
  ...d, debts: d.debts.some((y) => y.id === x.id) ? d.debts.map((y) => (y.id === x.id ? x : y)) : [...d.debts, x],
  transactions: d.transactions.map((t) => (t.id === refundId(x.id) ? { ...t, amount: x.amount } : t)),
})
