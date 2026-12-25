import { Field } from '../components'
import { useState } from 'react'
import { useWork } from '../useWork'
import { dayLabel, keyToDate } from '../dates'
import type { MeetingException, WorkMeeting } from '../work'

/** Modifier une réunion récurrente : seulement ce jour-là, ou toute la série */
export function MeetingForm({ meetingId, date, onDone }: { meetingId: string; date: string; onDone: () => void }) {
  const [w, set] = useWork()
  const m = w.meetings.find((x) => x.id === meetingId)
  const x = m?.exceptions?.[date]
  const [title, setTitle] = useState(x?.title ?? m?.title ?? '')
  const [start, setStart] = useState(x?.start ?? m?.start ?? '')
  const [end, setEnd] = useState((x && 'end' in x ? x.end : m?.end) ?? '')
  if (!m) return null
  const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)
  const hhmm = (n: number) => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
  /** Décaler le début garde la même durée */
  const moveStart = (v: string) => {
    if (v && start && end) setEnd(hhmm(Math.max(0, mins(end) + mins(v) - mins(start))))
    setStart(v)
  }

  const change = (fn: (m: WorkMeeting) => WorkMeeting) => {
    set((s) => ({ ...s, meetings: s.meetings.map((y) => (y.id === meetingId ? fn(y) : y)) }))
    onDone()
  }
  const withException = (e: MeetingException | null) => (y: WorkMeeting) => {
    const exceptions = { ...y.exceptions }
    if (e) exceptions[date] = e
    else delete exceptions[date]
    return { ...y, exceptions }
  }
  const fields = { title: title.trim() || m.title, start: start || m.start, end: end || undefined }

  return (
    <form className="stack" onSubmit={(e) => (e.preventDefault(), change(withException(fields)))}>
      <strong>👥 {m.title} · {dayLabel(keyToDate(date))}</strong>
      <Field label="Titre"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" /></Field>
      <div className="row">
        <label className="grow">Début <input type="time" value={start} onChange={(e) => moveStart(e.target.value)} /></label>
        <label className="grow">Fin <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      <button>Enregistrer pour ce jour seulement</button>
      <button type="button" onClick={() => change(withException({ cancelled: true }))}>🚫 Pas de réunion ce jour-là</button>
      <button type="button" onClick={() => change((y) => ({ ...withException(null)(y), ...fields }))}>Appliquer à toutes les fois</button>
      <div className="row">
        {x && <button type="button" className="link" onClick={() => change(withException(null))}>Rétablir comme d'habitude</button>}
        <button type="button" className="link" onClick={onDone}>Annuler</button>
      </div>
    </form>
  )
}
