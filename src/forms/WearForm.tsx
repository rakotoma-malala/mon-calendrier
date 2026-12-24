import { useState } from 'react'
import { useCollection } from '../collections'
import { Choice, FormButtons, PriceInput } from '../components'
import { today } from '../dates'
import type { Wear, WearKind } from '../types'

export const WEAR_KINDS: [WearKind, string][] = [['sneakers', '👟 Sneakers'], ['veste', '🧥 Vestes'], ['haut', '👕 Hauts'], ['bas', '👖 Bas'], ['accessoire', '🧢 Accessoires']]

export function WearForm({ editing, onDone }: { editing?: Wear; onDone: () => void }) {
  const col = useCollection('wears')
  const [w, setW] = useState<Omit<Wear, 'id'>>(editing ?? { name: '', kind: 'sneakers', addedAt: today() })
  const save = () => {
    const x = { ...w, name: w.name.trim(), brand: w.brand?.trim() || undefined }
    if (!x.name) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>👟 {editing ? 'Modifier' : 'Ajouter une pièce'}</h2>
      <Choice options={WEAR_KINDS} value={w.kind} onChange={(kind) => setW({ ...w, kind })} />
      <input value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} aria-label="Nom" placeholder="Nom (ex. Jordan 1 Chicago)" autoFocus={!editing} />
      <input value={w.brand ?? ''} onChange={(e) => setW({ ...w, brand: e.target.value })} aria-label="Marque" placeholder="Marque (facultatif)" />
      <PriceInput value={w.price} onChange={(price) => setW({ ...w, price })} placeholder="Prix payé en € (pour le prix par porté)" />
      <FormButtons off={!w.name.trim()} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}
