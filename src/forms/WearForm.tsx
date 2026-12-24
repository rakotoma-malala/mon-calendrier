import { useRef, useState } from 'react'
import { useCollection } from '../collections'
import { Choice, FormButtons, PriceInput } from '../components'
import { today } from '../dates'
import type { Wear, WearKind } from '../types'

export const WEAR_KINDS: [WearKind, string][] = [['sneakers', '👟 Sneakers'], ['veste', '🧥 Vestes'], ['haut', '👕 Hauts'], ['bas', '👖 Bas'], ['accessoire', '🧢 Accessoires']]

/** Pièce : ajout, modification (`editing`), ou ajout déjà rempli avec les infos d'une autre (`copy`) */
export function WearForm({ editing, copy, onDone }: { editing?: Wear; copy?: Wear; onDone: () => void }) {
  const col = useCollection('wears')
  const from = editing ?? copy
  const [w, setW] = useState<Omit<Wear, 'id'>>(from ? { ...(({ id: _, ...x }) => x)(from), addedAt: editing ? from.addedAt : today() } : { name: '', kind: 'sneakers', addedAt: today() })
  const [added, setAdded] = useState('')
  const name = useRef<HTMLInputElement>(null)
  const typed = w.name.trim()
  const twin = !editing && col.items.some((x) => x.name.toLowerCase() === typed.toLowerCase() && x.kind === w.kind)
  /** `more` : la fiche reste ouverte avec les mêmes infos, pour la pièce suivante */
  const save = (more = false) => {
    if (!typed) return
    const x = { ...w, name: typed, brand: w.brand?.trim() || undefined }
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    if (!more) return onDone()
    setAdded(typed)
    name.current?.focus()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>👟 {editing ? 'Modifier' : copy ? `Copie de ${copy.name}` : 'Ajouter une pièce'}</h2>
      {added && <p className="added" role="status">✓ {added}. Change ce qui est différent pour la suivante.</p>}
      <Choice options={WEAR_KINDS} value={w.kind} onChange={(kind) => setW({ ...w, kind })} />
      <input ref={name} value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} aria-label="Nom" placeholder="Nom (ex. Jordan 1 Chicago)" autoFocus={!editing}
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)} />
      {twin && !added && <p className="muted">Tu as déjà une pièce à ce nom : change un détail pour les reconnaître.</p>}
      <input value={w.brand ?? ''} onChange={(e) => setW({ ...w, brand: e.target.value })} aria-label="Marque" placeholder="Marque (facultatif)" />
      <PriceInput value={w.price} onChange={(price) => setW({ ...w, price })} placeholder="Prix payé en € (pour le prix par porté)" />
      <FormButtons off={!typed} finished={!!added && twin} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
      {!editing && <button type="button" disabled={!typed || twin} onClick={() => save(true)}>Ajouter et copier pour la suivante</button>}
    </form>
  )
}
