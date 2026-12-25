// Plats habituels : un appui met leurs ingrédients dans la liste de courses.
import { useState } from 'react'
import { useStore } from '../store'
import { useCollection } from '../collections'
import { useShopping } from '../shopping'
import { Field, FormButtons } from '../components'
import type { Dish } from '../types'

const IDEAS: [name: string, items: string][] = [
  ['Pâtes carbo', 'Spaghetti, Lardons, Œufs, Parmesan'], ['Pâtes bolo', 'Spaghetti, Viande hachée, Sauce tomate, Oignons, Parmesan'], ['Wraps poulet', 'Tortillas, Poulet, Salade, Tomates, Sauce'],
  ['Omelette', 'Œufs, Fromage râpé, Champignons'], ['Curry coco', 'Riz, Poulet, Lait de coco, Curry, Oignons'], ['Croque-monsieur', 'Pain de mie, Jambon, Fromage à croque'], ['Salade composée', 'Salade, Tomates, Thon, Maïs, Œufs'],
]
const split = (s: string) => s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)

export function DishForm({ editing, onDone }: { editing?: Dish; onDone: () => void }) {
  const col = useCollection('dishes')
  const [name, setName] = useState(editing?.name ?? '')
  const [items, setItems] = useState(editing?.items.join(', ') ?? '')
  const save = () => {
    const x = { name: name.trim(), items: split(items) }
    if (!x.name || !x.items.length) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>🍝 {editing ? 'Modifier le plat' : 'Plat habituel'}</h2>
      {!editing && <div className="chips wrap">{IDEAS.filter(([n]) => !col.items.some((x) => x.name === n)).map(([n, l]) => <button type="button" key={n} className={name === n ? 'on' : ''} onClick={() => { setName(n); setItems(l) }}>{n}</button>)}</div>}
      <Field label="Plat"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ou un autre plat" /></Field>
      <label className="muted">Ingrédients, séparés par des virgules
        <textarea value={items} onChange={(e) => setItems(e.target.value)} placeholder="Ex. riz, 2 avocats, saumon" />
      </label>
      <FormButtons off={!name.trim() || !split(items).length} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}

/** Mes plats : un appui = ingrédients dans la liste (sans doublon) */
export function DishChips({ onNew }: { onNew?: () => void }) {
  const { data } = useStore()
  const shop = useShopping()
  const [last, setLast] = useState<Dish>()
  if (!data.dishes.length && !onNew) return null
  return (
    <>
      <div className="chips">
        {data.dishes.map((x) => <button type="button" key={x.id} onClick={() => { shop.add(x.items.join(',')); setLast(x) }}>🍝 {x.name}</button>)}
        {onNew && <button type="button" onClick={onNew}>+ Plat habituel</button>}
      </div>
      {last && <p className="added" role="status">✓ {last.name} : {last.items.join(', ')}</p>}
    </>
  )
}
