import { useState } from 'react'
import { uid, useStore } from '../store'
import type { UserEvent } from '../types'
import { availability } from '../work'
import { dayKey } from '../dates'

/** Valeur d'un champ date + heure (heure locale) */
const local = (d = new Date()) => `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const plus = (v: string, ms: number) => local(new Date(new Date(v).getTime() + ms))

/**
 * Formulaire d'un événement perso : ajout, ou modification si `editing` est l'id d'un événement.
 * À remonter avec une `key` différente quand `editing` change.
 */
export function EventForm({ editing, onDone, date }: { editing: string | null; onDone: (id: null) => void; date?: string }) {
  const { data, update } = useStore()
  const old = editing ? data.events.find((x) => x.id === editing) : undefined
  /** Début proposé : maintenant, ou à la même heure le jour choisi */
  const initial = () => (old ? local(new Date(old.start)) : date ? `${date}${local().slice(10)}` : local())
  const [title, setTitle] = useState(old?.title ?? '')
  const [allDay, setAllDay] = useState(!!old?.allDay)
  const [start, setStart] = useState(initial)
  const [end, setEnd] = useState(old?.end ? local(new Date(old.end)) : '')
  const [note, setNote] = useState(old?.note ?? '')

  const startDate = start.slice(0, 10)
  const endDate = end.slice(0, 10) || startDate
  const wrongEnd = !!end && (allDay ? endDate < startDate : end <= start)
  /** Déplacer le début garde la durée ; un champ vidé (« Réinitialiser » de l'iPhone) garde la valeur d'avant */
  const moveStart = (v: string) => {
    if (!v) return
    if (end) setEnd(plus(end, new Date(v).getTime() - new Date(start).getTime()))
    setStart(v)
  }
  const reset = () => { setTitle(''); setNote(''); setEnd(''); setStart(initial()); onDone(null) }

  const remove = () => {
    if (!old || (old.rdv && !confirm('Supprimer ce rendez-vous ? La personne le verra « annulé ».'))) return
    // Un RDV supprimé est annulé tout de suite chez la personne : pas d'« Annuler » trompeur
    update((d) => ({ ...d, events: d.events.filter((e) => e.id !== old.id) }), old.rdv ? undefined : 'Événement supprimé')
    reset()
  }
  const save = () => {
    if (!title.trim() || wrongEnd) return
    const ev: UserEvent = {
      id: old?.id ?? uid(), section: 'sorties', title: title.trim(),
      ...(allDay
        ? { allDay: true, start: new Date(`${startDate}T00:00`).toISOString(), end: new Date(`${endDate}T23:59`).toISOString() }
        : { start: new Date(start).toISOString(), end: end ? new Date(end).toISOString() : undefined }),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(old?.rdv ? { rdv: old.rdv } : {}),
    }
    update((d) => ({ ...d, events: old ? d.events.map((e) => (e.id === old.id ? ev : e)) : [...d.events, ev] }))
    reset()
  }
  const dispo = availability(data.work, new Date(allDay ? `${startDate}T12:00` : start).toISOString(), end && !allDay && !wrongEnd ? new Date(end).toISOString() : undefined, allDay)

  return (
    <>
      {old && <p className="muted">✏️ Modification de l'événement</p>}
      <form className="card form" onSubmit={(e) => (e.preventDefault(), save())}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Titre" placeholder="Ex. Resto avec Léa, week-end à Lyon…" />
        <label className="check">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> Toute la journée
        </label>
        <label className="muted">
          {allDay ? 'Du' : 'Début'}
          {allDay ? (
            <input type="date" value={startDate} onChange={(e) => e.target.value && moveStart(`${e.target.value}${start.slice(10)}`)} />
          ) : (
            <input type="datetime-local" value={start} onChange={(e) => moveStart(e.target.value)} />
          )}
        </label>
        <label className="muted">
          {allDay ? 'Au (facultatif)' : 'Fin (facultatif)'}
          {allDay ? (
            <input type="date" value={end.slice(0, 10)} min={startDate} onChange={(e) => setEnd(e.target.value && `${e.target.value}${start.slice(10)}`)} />
          ) : (
            <input type="datetime-local" value={end} min={start} onFocus={() => !end && setEnd(plus(start, 2 * 3600e3))} onChange={(e) => setEnd(e.target.value)} />
          )}
        </label>
        {wrongEnd ? <p className="danger">La fin est avant le début.</p> : dispo && <p className="muted">{dispo}</p>}
        <input value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" placeholder="Note (facultatif)" />
        {old ? (
          <div className="row">
            <button disabled={!title.trim() || wrongEnd}>Enregistrer</button>
            <button type="button" onClick={reset}>Annuler</button>
            <button type="button" className="danger" onClick={remove}>Supprimer</button>
          </div>
        ) : (
          <button disabled={!title.trim() || wrongEnd}>Ajouter</button>
        )}
      </form>
    </>
  )
}
