import { useState } from 'react'
import { useCollection } from '../collections'
import { Choice, Field, FormButtons, Stars } from '../components'
import { today } from '../dates'
import { PLACE_KINDS } from '../places'
import type { Place, PlaceKind } from '../types'

export const kindOptions = Object.entries(PLACE_KINDS).map(([k, [e, l]]) => [k, `${e} ${l}`] as [PlaceKind, string])

/** Resto ou lieu : ajout, ou modification avec `editing` */
export function PlaceForm({ editing, onDone }: { editing?: Place; onDone: () => void }) {
  const col = useCollection('places')
  const [p, setP] = useState<Omit<Place, 'id'>>(editing ?? { name: '', kind: 'resto', status: 'a-tester', addedAt: today() })
  const save = () => {
    const x = { ...p, name: p.name.trim(), where: p.where?.trim() || undefined, review: p.review?.trim() || undefined }
    if (!x.name) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>🍽️ {editing ? 'Modifier' : 'Resto ou lieu'}</h2>
      <Field label="Nom"><input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Nom" autoFocus={!editing} /></Field>
      <Choice options={kindOptions} value={p.kind} onChange={(kind) => setP({ ...p, kind })} />
      <Field label="Où"><input value={p.where ?? ''} onChange={(e) => setP({ ...p, where: e.target.value })} placeholder="Où (ville, quartier : pour l’ouvrir dans Plans)" /></Field>
      <Choice options={[['a-tester', 'À tester'], ['fait', 'Déjà fait']]} value={p.status} onChange={(status) => setP({ ...p, status, doneAt: status === 'fait' ? p.doneAt ?? today() : undefined })} />
      {p.status === 'fait' && <>
        <Stars value={p.rating} onChange={(rating) => setP({ ...p, rating })} />
        <label className="muted">Le <input type="date" value={p.doneAt ?? today()} onChange={(e) => e.target.value && setP({ ...p, doneAt: e.target.value })} /></label>
      </>}
      <Field label="Avis"><textarea value={p.review ?? ''} onChange={(e) => setP({ ...p, review: e.target.value })} placeholder={p.status === 'fait' ? 'Ton avis, le plat à reprendre…' : 'Qui te l’a conseillé, ce qu’il faut prendre…'} /></Field>
      <FormButtons off={!p.name.trim()} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}
