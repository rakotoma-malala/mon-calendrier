import { useState } from 'react'
import { uid, useStore } from '../store'
import type { Transaction, TxKind } from '../types'
import { EXPENSE_CATEGORIES, INCOME_SOURCES } from '../budget/logic'

export const cats = (k: TxKind) => (k === 'depense' ? EXPENSE_CATEGORIES : INCOME_SOURCES)
export const parseAmount = (s: string) => Math.abs(Number(s.replace(/\s/g, '').replace(',', '.'))) || 0
export const newTx = (kind: TxKind, date: string): Transaction => ({ id: uid(), date, kind, amount: 0, label: '', category: cats(kind)[0] })

/** Dépense ou revenu : saisie / modification */
export function TxForm({ initial, onSave, onCancel, onDelete }: { initial: Transaction; onSave: (t: Transaction) => void; onCancel: () => void; onDelete?: () => void }) {
  const [t, setT] = useState(initial)
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount).replace('.', ',') : '')
  const set = (p: Partial<Transaction>) => setT((x) => ({ ...x, ...p }))
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); const a = parseAmount(amount); if (a && t.label.trim()) onSave({ ...t, amount: a, label: t.label.trim() }) }}>
      <div className="seg">
        {(['depense', 'revenu'] as const).map((k) => (
          <button type="button" key={k} className={t.kind === k ? 'on' : ''} onClick={() => set({ kind: k, category: cats(k)[0] })}>{k === 'depense' ? '➖ Dépense' : '➕ Revenu'}</button>
        ))}
      </div>
      <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Montant (€)" inputMode="decimal" autoFocus />
      <input value={t.label} onChange={(e) => set({ label: e.target.value })} placeholder={t.kind === 'depense' ? 'À quoi ça correspond (ex. Courses Carrefour)' : 'Ex. Salaire décembre'} />
      <select value={t.category} onChange={(e) => set({ category: e.target.value })}>
        {cats(t.kind).map((c) => <option key={c}>{c}</option>)}
      </select>
      <input type="date" value={t.date} onChange={(e) => set({ date: e.target.value })} />
      <input value={t.note ?? ''} onChange={(e) => set({ note: e.target.value || undefined })} placeholder="Note (facultatif)" />
      {t.recurringId && <p className="muted">🔁 Créée automatiquement par une dépense récurrente.</p>}
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => confirm('Supprimer ?') && onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}


/** Ajouter une dépense (ou un revenu) depuis n'importe où */
export function QuickTx({ date, onDone }: { date: string; onDone: () => void }) {
  const { update } = useStore()
  return <TxForm initial={newTx('depense', date)} onCancel={onDone} onSave={(t) => { update((d) => ({ ...d, transactions: [...d.transactions, t] })); onDone() }} />
}
