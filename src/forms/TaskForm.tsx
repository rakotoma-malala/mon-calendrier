import { useState } from 'react'
import { useTasks } from '../tasks'
import { today } from '../dates'
import type { WorkTask } from '../types'
import type { Preset } from '../addActions'

export const duree = (a?: string, b?: string) => {
  if (!a || !b) return ''
  const m = (+b.slice(0, 2) * 60 + +b.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3))
  if (m <= 0) return ''
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`
}

/** Formulaire d'ajout / modification d'une tâche (utilisé aussi par le calendrier) */
export function TaskForm({ date, setDate, editing, onDone, compact, pickDate, preset }: { pickDate?: boolean; preset?: Pick<Preset, 'title' | 'time' | 'end'>; date: string; setDate: (d: string) => void; editing?: WorkTask; onDone?: () => void; compact?: boolean }) {
  const [text, setText] = useState(editing?.text ?? preset?.title ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [start, setStart] = useState(editing?.start ?? preset?.time ?? '')
  const [end, setEnd] = useState(editing?.end ?? preset?.end ?? '')
  const [open, setOpen] = useState(!!editing || !!preset)
  const editId = editing?.id
  const isFuture = date > today()

  const reset = () => { setText(''); setNote(''); setStart(''); setEnd(''); setOpen(false); onDone?.() }
  const save = () => {
    if (!text.trim()) return
    const fields = { date, text: text.trim(), note: note.trim() || undefined, start: start || undefined, end: end || undefined }
    if (editId) tasks.edit(editId, fields)
    else tasks.add(fields, today())
    reset()
  }
  const tasks = useTasks()
  const done = (editId && tasks.byId(editId)?.done) ?? false
  const toggleDone = () => editId && tasks.toggle(editId)
  const remove = () => { if (editId) tasks.remove(editId); reset() }

  return (
    <form className="stack" onSubmit={(e) => (e.preventDefault(), save())}>
      {editId && compact && (
        <button type="button" onClick={toggleDone}>{done ? '✅ Faite — toucher pour décocher' : '⬜ À faire — toucher pour cocher'}</button>
      )}
      <div className="row">
        <input className="grow" value={text} onFocus={() => setOpen(true)} onChange={(e) => setText(e.target.value)} placeholder={isFuture ? 'Tâche prévue' : "Ce que j'ai fait"} />
        <button>{editId ? 'OK' : 'Ajouter'}</button>
      </div>
      {open && (
        <>
          <div className="row">
            <label className="grow">Début <input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="grow">Fin <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
            {duree(start, end) && <span className="muted">{duree(start, end)}</span>}
          </div>
          {(editId || pickDate) && <label>Date <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>}
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Description (facultatif)" />
          <div className="row">
            <button type="button" className="link" onClick={reset}>Annuler</button>
            {editId && compact && <button type="button" className="link danger" onClick={remove}>Supprimer</button>}
          </div>
        </>
      )}
    </form>
  )
}
