import { useEffect, useState } from 'react'
import { uid, useStore } from '../store'
import { buildAgenda } from '../agenda'
import { Empty, ItemRow } from '../components'
import type { UserEvent } from '../types'
import { availability, defaultWork, STATUS_LABEL, statusOf, holidayOf } from '../work'
import { today } from '../dates'

const local = (d = new Date()) => {
  const r = new Date(d)
  r.setMinutes(r.getMinutes() - r.getTimezoneOffset())
  return r.toISOString().slice(0, 16)
}
const plusHours = (v: string, h: number) => local(new Date(new Date(v).getTime() + h * 3600e3))

/** Formulaire d'un événement perso : ajout, ou modification si `editing` est l'id d'un événement */
export function EventForm({ editing, onDone }: { editing: string | null; onDone: (id: null) => void }) {
  const { data, update } = useStore()
  const [title, setTitle] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [start, setStart] = useState(local)
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')

  const reset = () => { setTitle(''); setNote(''); setEnd(''); setStart(local()); if (editing) setAllDay(false); onDone(null) }
  useEffect(() => {
    const e = data.events.find((x) => x.id === editing)
    if (!e) return
    setTitle(e.title)
    setNote(e.note ?? '')
    setAllDay(!!e.allDay)
    setStart(local(new Date(e.start)))
    setEnd(e.end ? local(new Date(e.end)) : '')
  }, [editing])
  const remove = () => {
    if (!editing || !confirm('Supprimer cet événement ?')) return
    update((d) => ({ ...d, events: d.events.filter((e) => e.id !== editing) }))
    reset()
  }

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
    if (editing) ev.id = editing
    update((d) => ({ ...d, events: editing ? d.events.map((e) => (e.id === editing ? ev : e)) : [...d.events, ev] }))
    reset()
  }
  return (
    <>
      {editing && <p className="muted">✏️ Modification de l'événement</p>}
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
        {(() => {
          const a = start && availability(data.work ?? defaultWork, new Date(allDay ? `${startDate}T12:00` : start).toISOString(), end && !allDay ? new Date(end).toISOString() : undefined, allDay)
          return a ? <p className="muted">{a}</p> : null
        })()}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (facultatif)" />
        {editing ? (
          <div className="row">
            <button>Enregistrer</button>
            <button type="button" onClick={reset}>Annuler</button>
            <button type="button" className="danger" onClick={remove}>Supprimer</button>
          </div>
        ) : (
          <button>Ajouter</button>
        )}
      </form>
    </>
  )
}

export default function Sorties() {
  const { data } = useStore()
  const [editing, setEditing] = useState<string | null>(null)
  const edit = (id: string) => { setEditing(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const agenda = buildAgenda({ events: data.events.filter((e) => e.section === 'sorties') })
  const w = data.work ?? defaultWork
  const items = agenda.items.map((i) => {
    const a = availability(w, i.start, i.end, i.allDay)
    return a ? { ...i, detail: [i.detail, a].filter(Boolean).join(' · ') } : i
  })
  const st = statusOf(w, today())
  const todayLabel = st ? (st === 'bureau' || st === 'tt' ? `${STATUS_LABEL[st]} ${w.start}–${w.end}${st === 'tt' ? ' · possiblement libre' : ''}` : `${STATUS_LABEL[st]} · libre`) : holidayOf(today()) ? `🎉 Férié · libre` : '😎 Week-end · libre'
  const over = (i: (typeof items)[number]) => agenda.isOver(i)

  return (
    <>
      <p className="muted">Aujourd’hui : {todayLabel}</p>
      <EventForm editing={editing} onDone={setEditing} />
      <h2 className="day">À venir</h2>
      {items.some((i) => !over(i)) ? (
        <ul className="list">{items.filter((i) => !over(i)).map((i) => <ItemRow key={i.id} item={i} onClick={() => edit(i.id)} />)}</ul>
      ) : <Empty>Rien de prévu.</Empty>}
      <h2 className="day">Déjà faites</h2>
      {items.some(over) ? (
        <ul className="list">{items.filter(over).reverse().map((i) => <ItemRow key={i.id} item={i} onClick={() => edit(i.id)} />)}</ul>
      ) : <Empty>Rien pour l'instant.</Empty>}
    </>
  )
}
