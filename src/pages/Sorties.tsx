import { useState } from 'react'
import { uid, useStore } from '../store'
import { agendaItems } from '../agenda'
import { Empty, ItemRow } from '../components'
import type { UserEvent } from '../types'

const local = (d = new Date()) => {
  const r = new Date(d)
  r.setMinutes(r.getMinutes() - r.getTimezoneOffset())
  return r.toISOString().slice(0, 16)
}
const plusHours = (v: string, h: number) => local(new Date(new Date(v).getTime() + h * 3600e3))

export default function Sorties() {
  const { data, update } = useStore()
  const [title, setTitle] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [start, setStart] = useState(local)
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')

  const startDate = start.slice(0, 10)
  const add = () => {
    if (!title.trim()) return
    const ev: UserEvent = allDay
      ? {
          id: uid(), section: 'sorties', title: title.trim(), allDay: true,
          start: new Date(`${startDate}T00:00`).toISOString(),
          end: new Date(`${(end.slice(0, 10) || startDate) < startDate ? startDate : end.slice(0, 10) || startDate}T23:59`).toISOString(),
        }
      : {
          id: uid(), section: 'sorties', title: title.trim(), start: new Date(start).toISOString(),
          end: end && end > start ? new Date(end).toISOString() : undefined,
        }
    if (note.trim()) ev.note = note.trim()
    update((d) => ({ ...d, events: [...d.events, ev] }))
    setTitle('')
    setNote('')
    setEnd('')
  }
  const items = agendaItems(data.events.filter((e) => e.section === 'sorties'), [])
  const now = new Date().toISOString()
  const over = (i: { start: string; end?: string }) => (i.end ?? i.start) < now

  return (
    <>
      <form className="card form" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Resto avec Léa, week-end à Lyon…" />
        <label className="check">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> Toute la journée
        </label>
        <label className="muted">
          {allDay ? 'Du' : 'Début'}
          {allDay ? (
            <input type="date" value={startDate} onChange={(e) => setStart(`${e.target.value}${start.slice(10)}`)} />
          ) : (
            <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          )}
        </label>
        <label className="muted">
          {allDay ? 'Au (facultatif)' : 'Fin (facultatif)'}
          {allDay ? (
            <input type="date" value={end.slice(0, 10)} min={startDate} onChange={(e) => setEnd(e.target.value)} />
          ) : (
            <input type="datetime-local" value={end} min={start} onFocus={() => !end && setEnd(plusHours(start, 2))} onChange={(e) => setEnd(e.target.value)} />
          )}
        </label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (facultatif)" />
        <button>Ajouter</button>
      </form>
      <h2 className="day">À venir</h2>
      {items.some((i) => !over(i)) ? (
        <ul className="list">{items.filter((i) => !over(i)).map((i) => <ItemRow key={i.id} item={i} />)}</ul>
      ) : <Empty>Rien de prévu.</Empty>}
      <h2 className="day">Déjà faites</h2>
      {items.some(over) ? (
        <ul className="list">{items.filter(over).reverse().map((i) => <ItemRow key={i.id} item={i} />)}</ul>
      ) : <Empty>Rien pour l'instant.</Empty>}
    </>
  )
}
