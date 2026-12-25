import { useState } from 'react'
import { uid, useStore } from '../store'
import type { Repeat, UserEvent } from '../types'
import { findEvent, occurrenceOf, repeatOps, REPEATS } from '../repeat'
import { dropEvent } from '../shareSync'
import { availability } from '../work'
import { addDays, dayKey, dayLabel, keyToDate } from '../dates'
import type { Preset } from '../addActions'
import { useItemEditor } from '../ItemEditor'
import { ToCalendarLink } from './ToCalendar'
import { TravelField } from './TravelField'

/** Valeur d'un champ date + heure (heure locale) */
const local = (d = new Date()) => `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const plus = (v: string, ms: number) => local(new Date(new Date(v).getTime() + ms))

/**
 * Formulaire d'un événement perso : ajout, ou modification si `editing` est l'id d'un événement (ou d'une
 * seule fois d'un événement qui se répète : le choix « cette fois / toutes les fois » apparaît alors).
 * À remonter avec une `key` différente quand `editing` change.
 */
export function EventForm({ editing, onDone, date, preset }: { editing: string | null; onDone: (id: null) => void; date?: string; preset?: Preset }) {
  const { data, update } = useStore()
  const hit = editing ? findEvent(data.events, editing) : undefined
  /** Jour de la fois touchée, si l'événement se répète */
  const day = hit?.event.repeat ? hit.day : undefined
  const old = hit && (day ? { ...occurrenceOf(hit.event, day), id: hit.event.id } : hit.event)
  /** Début proposé : maintenant, ou à la même heure le jour choisi */
  const initial = () => (old ? local(new Date(old.start)) : date ? `${date}${preset?.time ? `T${preset.time}` : local().slice(10)}` : local())
  const [title, setTitle] = useState(old?.title ?? preset?.title ?? '')
  const [allDay, setAllDay] = useState(old ? !!old.allDay : !!preset?.countdown || !!preset?.allDay)
  const [countdown, setCountdown] = useState(old ? !!old.countdown : !!preset?.countdown)
  const [start, setStart] = useState(initial)
  const [end, setEnd] = useState(() => {
    if (old?.end) return local(new Date(old.end))
    if (preset?.lastDay) return `${preset.lastDay}T12:00`
    // Une fin avant le début (22 h → 2 h) est le lendemain
    return preset?.end && date ? `${preset.time && preset.end <= preset.time ? dayKey(addDays(keyToDate(date), 1)) : date}T${preset.end}` : ''
  })
  const [travel, setTravel] = useState(old?.travel)
  const [note, setNote] = useState(old?.note ?? '')
  const [repeat, setRepeat] = useState<Repeat | ''>(old?.repeat ?? preset?.repeat ?? '')
  const [until, setUntil] = useState(old?.repeatUntil ?? '')
  /** Changements pas encore enregistrés : le Calendrier recevrait l'ancienne version */
  const [touched, setTouched] = useState(false)
  const { create } = useItemEditor()

  const startDate = start.slice(0, 10)
  const endDate = end.slice(0, 10) || startDate
  const wrongEnd = !!end && (allDay ? endDate < startDate : end <= start)
  /** Déplacer le début garde la durée ; un champ vidé (« Réinitialiser » de l'iPhone) garde la valeur d'avant */
  const moveStart = (v: string) => {
    if (!v) return
    if (end) setEnd(plus(end, new Date(v).getTime() - new Date(start).getTime()))
    setStart(v)
  }
  const reset = () => { setTitle(''); setNote(''); setEnd(''); setRepeat(''); setUntil(''); setCountdown(false); setTravel(undefined); setStart(initial()); onDone(null) }

  const remove = () => {
    if (!old || (old.rdv && !confirm('Supprimer ce rendez-vous ? La personne le verra « annulé ».'))) return
    // Un RDV supprimé est annulé tout de suite chez la personne : pas d'« Annuler » trompeur
    update((d) => dropEvent(d, old.id), old.rdv ? undefined : 'Événement supprimé')
    reset()
  }
  const skipOnce = () => { update((d) => ({ ...d, events: repeatOps.skip(d.events, old!.id, day!) }), 'Supprimé pour cette fois'); reset() }
  /** `once` : seulement la fois touchée ; sinon l'événement entier (toutes les fois) */
  const save = (once = false) => {
    if (!title.trim() || wrongEnd) return
    const ev: UserEvent = {
      id: old?.id ?? uid(), section: 'sorties', title: title.trim(),
      ...(allDay
        ? { allDay: true, start: new Date(`${startDate}T00:00`).toISOString(), end: new Date(`${endDate}T23:59`).toISOString() }
        : { start: new Date(start).toISOString(), end: end ? new Date(end).toISOString() : undefined }),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(travel && !allDay ? { travel } : {}),
      ...(old?.rdv ? { rdv: old.rdv, rdvAt: old.rdvAt } : {}),
      ...(countdown && !repeat ? { countdown: true } : {}),
      ...(repeat ? { repeat, ...(until ? { repeatUntil: until } : {}), ...(old?.skip ? { skip: old.skip } : {}), ...(repeat === 'an' && old?.born ? { born: old.born } : {}) } : {}),
    }
    update((d) => ({
      ...d,
      events: !old ? [...d.events, ev]
        : !day ? d.events.map((e) => (e.id === old.id ? ev : e))
        : once ? repeatOps.detach(d.events, old.id, day, { ...ev, id: uid() })
        : repeatOps.editAll(d.events, old.id, day, ev),
    }))
    reset()
  }
  const dispo = availability(data.work, new Date(allDay ? `${startDate}T12:00` : start).toISOString(), end && !allDay && !wrongEnd ? new Date(end).toISOString() : undefined, allDay)

  /** Fréquence changée : ça ne peut plus concerner une seule fois */
  const onceOk = day && repeat === (old?.repeat ?? '') && until === (old?.repeatUntil ?? '')
  const off = !title.trim() || wrongEnd

  return (
    <>
      {old && <p className="muted">✏️ {day ? `Événement qui se répète · ${dayLabel(keyToDate(day))}` : "Modification de l'événement"}</p>}
      <form className="card form" onChange={() => setTouched(true)} onSubmit={(e) => (e.preventDefault(), save(!!onceOk))}>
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
        {!allDay && <TravelField value={travel} onChange={setTravel} start={start} />}
        {!old?.rdv && (
          <label className="muted">
            Se répète
            <select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | '')}>
              <option value="">Jamais</option>
              {Object.entries(REPEATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        {repeat && repeat !== 'an' && <label className="muted">Jusqu'au (facultatif) <input type="date" value={until} min={startDate} onChange={(e) => setUntil(e.target.value)} /></label>}
        {repeat === 'an' && allDay && <p className="muted">🎂 Un anniversaire ne te met pas « occupé » sur ton lien partagé.</p>}
        {!repeat && <label className="check"><input type="checkbox" checked={countdown} onChange={(e) => setCountdown(e.target.checked)} /> ⏱️ Compte à rebours sur l’accueil</label>}
        <input value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" placeholder="Note (facultatif)" />
        {day ? (
          <>
            {onceOk && <button disabled={off}>Seulement ce jour-là</button>}
            <button type={onceOk ? 'button' : 'submit'} disabled={off} onClick={onceOk ? () => save() : undefined}>{onceOk ? 'Toutes les fois' : 'Enregistrer pour toutes les fois'}</button>
            <div className="row">
              <button type="button" className="grow" onClick={skipOnce}>🚫 Pas cette fois</button>
              <button type="button" className="danger grow" onClick={remove}>Tout supprimer</button>
            </div>
            <button type="button" className="link" onClick={reset}>Annuler</button>
          </>
        ) : old ? (
          <div className="row">
            <button disabled={off}>Enregistrer</button>
            <button type="button" onClick={reset}>Annuler</button>
            <button type="button" className="danger" onClick={remove}>Supprimer</button>
          </div>
        ) : (
          <button disabled={off}>Ajouter</button>
        )}
      </form>
      {old && !touched && <ToCalendarLink onClick={() => create('iphone', undefined, { event: editing! })} />}
    </>
  )
}
