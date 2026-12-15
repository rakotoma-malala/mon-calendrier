import { useEffect, useState } from 'react'
import { uid, useStore } from '../store'
import type { UserEvent } from '../types'
import { availability } from '../work'

const local = (d = new Date()) => {
  const r = new Date(d)
  r.setMinutes(r.getMinutes() - r.getTimezoneOffset())
  return r.toISOString().slice(0, 16)
}
const plusHours = (v: string, h: number) => local(new Date(new Date(v).getTime() + h * 3600e3))

/** Formulaire d'un événement perso : ajout, ou modification si `editing` est l'id d'un événement */
export function EventForm({ editing, onDone, date }: { editing: string | null; onDone: (id: null) => void; date?: string }) {
  /** Début proposé : maintenant, ou à la même heure le jour choisi */
  const initial = () => (date ? `${date}${local().slice(10)}` : local())
  const { data, update } = useStore()
  const [title, setTitle] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [start, setStart] = useState(initial)
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')

  const reset = () => { setTitle(''); setNote(''); setEnd(''); setStart(initial()); if (editing) setAllDay(false); onDone(null) }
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
    if (editing) {
      ev.id = editing
      const rdv = data.events.find((e) => e.id === editing)?.rdv
      if (rdv) ev.rdv = rdv
    }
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
          const a = start && availability(data.work, new Date(allDay ? `${startDate}T12:00` : start).toISOString(), end && !allDay ? new Date(end).toISOString() : undefined, allDay)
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

