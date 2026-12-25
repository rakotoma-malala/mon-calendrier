import { Field, Tabs } from '../components'
import { useState } from 'react'
import { uid, useStore } from '../store'
import type { Transaction, TxKind } from '../types'
import { useBudget } from '../budget/budget'
import { People } from './People'
import type { Preset } from '../addActions'
import { tripOn } from '../trips'
import { shareOf } from '../budget/split'
import { EXPENSE_CATEGORIES, euros, guessCategory, INCOME_SOURCES, parseAmount } from '../budget/logic'

export const cats = (k: TxKind) => (k === 'depense' ? EXPENSE_CATEGORIES : INCOME_SOURCES)
export const newTx = (kind: TxKind, date: string): Transaction => ({ id: uid(), date, kind, amount: 0, label: '', category: cats(kind)[0] })

/** Dépense ou revenu : saisie / modification. `onSave` reçoit aussi avec qui la dépense est partagée */
export function TxForm({ initial, onSave, onCancel, onDelete }: { initial: Transaction; onSave: (t: Transaction, people: string[]) => void; onCancel: () => void; onDelete?: () => void }) {
  const [t, setT] = useState(initial)
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount).replace('.', ',') : '')
  const set = (p: Partial<Transaction>) => setT((x) => ({ ...x, ...p }))
  // Catégorie devinée d'après le nom, tant que tu ne l'as pas choisie toi-même
  const { data } = useStore()
  const [picked, setPicked] = useState(!!initial.label)
  const [shared, setShared] = useState(false)
  const [people, setPeople] = useState<string[]>([])
  // Voyage en cours ce jour-là (ou celui de la ligne) : une nouvelle dépense y va toute seule, une ancienne garde son choix
  const trip = data.trips.find((x) => x.id === t.trip) ?? tripOn(data.trips, t.date)
  const [inTrip, setInTrip] = useState<boolean>()
  const onTrip = t.kind === 'depense' && !!trip && (inTrip ?? (t.trip === trip.id || !initial.label))
  const parts = data.debts.filter((x) => x.txId === t.id), each = shareOf(parseAmount(amount), people.length)
  const setLabel = (label: string) => setT((x) => ({ ...x, label, ...(picked ? {} : { category: guessCategory(label, x.kind, data.transactions) ?? (x.trip ? '✈️ Voyages' : cats(x.kind)[0]) }) }))
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); const a = parseAmount(amount); if (a && t.label.trim()) onSave({ ...t, amount: a, label: t.label.trim(), trip: onTrip ? trip!.id : undefined }, t.kind === 'depense' && shared ? people : []) }}>
      <Tabs options={[['depense', '➖ Dépense'], ['revenu', '➕ Revenu']]} value={t.kind} onChange={(k) => set({ kind: k, category: (picked ? null : guessCategory(t.label, k, data.transactions)) ?? cats(k)[0] })} />
      <Field label="Montant (€)"><input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Montant (€)" inputMode="decimal" autoFocus /></Field>
      <Field label="À quoi ça correspond"><input value={t.label} onChange={(e) => setLabel(e.target.value)} placeholder={t.kind === 'depense' ? 'À quoi ça correspond (ex. Courses Carrefour)' : 'Ex. Salaire décembre'} /></Field>
      <Field label="Catégorie"><select value={t.category} onChange={(e) => { setPicked(true); set({ category: e.target.value }) }}>
        {cats(t.kind).map((c) => <option key={c}>{c}</option>)}
      </select></Field>
      <Field label="Date"><input type="date" value={t.date} onChange={(e) => e.target.value && set({ date: e.target.value })} /></Field>
      <Field label="Note"><input value={t.note ?? ''} onChange={(e) => set({ note: e.target.value || undefined })} placeholder="Note (facultatif)" /></Field>
      {t.kind === 'depense' && trip && <label className="check"><input type="checkbox" checked={onTrip} onChange={(e) => setInTrip(e.target.checked)} /> 🧳 Voyage : {trip.name}</label>}
      {t.kind === 'depense' && (parts.length ? <p className="muted">🤝 Partagée : {parts.map((x) => `${x.who} ${euros(x.amount)}${x.settledAt ? ' (remboursé)' : ''}`).join(', ')}. Si tu changes le montant, les parts suivent.</p> : <>
        <label className="check"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /> 🤝 Partagée avec quelqu’un</label>
        {shared && <People value={people} onChange={setPeople} />}
        {shared && people.length > 0 && each > 0 && <p className="muted">{people.join(', ')} : {euros(each)} {people.length > 1 ? 'chacun' : 'à te rendre'}, noté dans « Qui doit quoi ».</p>}
      </>)}
      {t.recurringId && <p className="muted">🔁 Créée automatiquement par une dépense récurrente.</p>}
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}


/** Ajouter une dépense (ou un revenu) depuis n'importe où */
export function QuickTx({ date, preset, onDone }: { date: string; preset?: Preset; onDone: () => void }) {
  const { saveTx } = useBudget()
  const { data } = useStore()
  // Déjà rempli depuis « une phrase » : catégorie devinée comme si tu avais tapé le nom ici
  const [initial] = useState(() => {
    const t = newTx(preset?.income ? 'revenu' : 'depense', date)
    return preset?.title ? { ...t, label: preset.title, amount: preset.amount ?? 0, category: guessCategory(preset.title, t.kind, data.transactions) ?? '📦 Autre', trip: preset.income ? undefined : tripOn(data.trips, date)?.id } : t
  })
  return <TxForm initial={initial} onCancel={onDone} onSave={(t, people) => { saveTx(t, people); onDone() }} />
}
