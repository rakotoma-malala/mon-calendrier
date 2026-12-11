import { useState } from 'react'
import { uid, useStore } from '../store'
import { agendaItems } from '../agenda'
import { Empty, ItemRow } from '../components'

const nowLocal = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

export default function Sorties() {
  const { data, update } = useStore()
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState(nowLocal)
  const [note, setNote] = useState('')

  const add = () => {
    if (!title.trim()) return
    const ev = { id: uid(), section: 'sorties' as const, title: title.trim(), start: new Date(when).toISOString(), note: note.trim() || undefined }
    update((d) => ({ ...d, events: [...d.events, ev] }))
    setTitle('')
    setNote('')
  }
  const items = agendaItems(data.events.filter((e) => e.section === 'sorties'), [])
  const now = new Date().toISOString()

  return (
    <>
      <form className="card form" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Resto avec Léa, rdv médecin…" />
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (facultatif)" />
        <button>Ajouter</button>
      </form>
      <h2 className="day">À venir</h2>
      {items.some((i) => i.start >= now) ? <ul className="list">{items.filter((i) => i.start >= now).map((i) => <ItemRow key={i.id} item={i} />)}</ul> : <Empty>Rien de prévu.</Empty>}
      <h2 className="day">Déjà faites</h2>
      {items.some((i) => i.start < now) ? <ul className="list">{items.filter((i) => i.start < now).reverse().map((i) => <ItemRow key={i.id} item={i} />)}</ul> : <Empty>Rien pour l'instant.</Empty>}
    </>
  )
}
