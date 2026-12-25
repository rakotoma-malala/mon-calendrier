// Envie d'achat : on la note, et la question revient 2 semaines plus tard, à froid.
import { useState } from 'react'
import { useStore } from '../store'
import { useCollection } from '../collections'
import { useBudget } from '../budget/budget'
import { Field, FormButtons, PriceInput } from '../components'
import { today } from '../dates'
import { askLater, leftThisMonth, wishDetail } from '../pense'
import { newTx, TxForm } from './TxForm'
import { guessCategory } from '../budget/logic'
import type { Wish } from '../types'

export function WishForm({ editing, onDone }: { editing?: Wish; onDone: () => void }) {
  const col = useCollection('wishes')
  const [w, setW] = useState<Omit<Wish, 'id'>>(editing ?? { name: '', addedAt: today(), askAt: askLater(today()) })
  const save = () => {
    const x = { ...w, name: w.name.trim() }
    if (!x.name) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>💭 {editing ? 'Modifier' : 'Envie d’achat'}</h2>
      <Field label="Ce qui te tente"><input value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} placeholder="Ce qui te tente (ex. casque Bose)" autoFocus={!editing} /></Field>
      <Field label="Prix en €"><PriceInput value={w.price} onChange={(price) => setW({ ...w, price })} placeholder="Prix en € (facultatif)" /></Field>
      <label className="muted">On en reparle le <input type="date" value={w.askAt} onChange={(e) => e.target.value && setW({ ...w, askAt: e.target.value })} /></label>
      {!editing && <p className="muted">Ce jour-là, l’accueil te demande si tu en as toujours envie, avec ce qu’il te reste dans le mois.</p>}
      <FormButtons off={!w.name.trim()} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}

/** « Toujours envie ? » : acheter (la dépense est déjà remplie), renoncer, ou attendre encore */
export function WishDecision({ wish, onBuy }: { wish: Wish; onBuy: () => void }) {
  const { data } = useStore()
  const { patch } = useCollection('wishes')
  const day = today()
  const set = (p: Partial<Wish>, label: string) => patch(wish.id, p, label)
  return (
    <section className="card pick">
      <small>Toujours envie ?</small>
      <strong>{wish.name}</strong>
      <span className="muted">{wishDetail(wish, leftThisMonth(data, day))}</span>
      <div className="row"><button type="button" className="primary grow" onClick={onBuy}>Je l’achète</button><button type="button" className="grow" onClick={() => set({ decided: 'non', decidedAt: day }, 'Envie passée')}>Plus envie</button></div>
      <button type="button" onClick={() => set({ askAt: askLater(day) }, 'On en reparle dans 2 semaines')}>Encore 2 semaines</button>
    </section>
  )
}

export function WishBuy({ wish, onDone }: { wish: Wish; onDone: () => void }) {
  const { data } = useStore()
  const { patch } = useCollection('wishes')
  const { saveTx } = useBudget()
  const tx = newTx('depense', today())
  return (
    <>
      <h2>💸 {wish.name}</h2>
      <TxForm initial={{ ...tx, label: wish.name, amount: wish.price ?? 0, category: guessCategory(wish.name, 'depense', data.transactions) ?? '🛍️ Shopping' }} onCancel={onDone}
        onSave={(t, people) => { saveTx(t, people); patch(wish.id, { decided: 'achete', decidedAt: today() }); onDone() }} />
    </>
  )
}
