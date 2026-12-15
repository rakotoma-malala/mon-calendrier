import { useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { addDays, dayKey, dayLabel, keyToDate, today } from '../dates'
import type { WorkTask } from '../types'

const duree = (a?: string, b?: string) => {
  if (!a || !b) return ''
  const m = (+b.slice(0, 2) * 60 + +b.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3))
  if (m <= 0) return ''
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`
}

/** Formulaire d'ajout / modification d'une tâche (utilisé aussi par le calendrier) */
export function TaskForm({ date, setDate, editing, onDone, compact, pickDate }: { pickDate?: boolean; date: string; setDate: (d: string) => void; editing?: WorkTask; onDone?: () => void; compact?: boolean }) {
  const [text, setText] = useState(editing?.text ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [start, setStart] = useState(editing?.start ?? '')
  const [end, setEnd] = useState(editing?.end ?? '')
  const [open, setOpen] = useState(!!editing)
  const editId = editing?.id
  const isFuture = date > today()

  const reset = () => { setText(''); setNote(''); setStart(''); setEnd(''); setOpen(false); onDone?.() }
  const save = () => {
    if (!text.trim()) return
    const fields = { date, text: text.trim(), note: note.trim() || undefined, start: start || undefined, end: end || undefined }
    update((d) => ({
      ...d,
      tasks: editId
        ? d.tasks.map((t) => (t.id === editId ? { ...t, ...fields } : t))
        : [...d.tasks, { id: uid(), done: !isFuture, ...fields }],
    }))
    reset()
  }
  const { data, update } = useStore()
  const done = data.tasks.find((t) => t.id === editId)?.done ?? false
  const toggleDone = () => update((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === editId ? { ...t, done: !t.done } : t)) }))
  const remove = () => { update((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== editId) })); reset() }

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

export default function Travail() {
  const { data, update } = useStore()
  const [date, setDate] = useState(today())
  const [editing, setEditing] = useState<WorkTask | null>(null)
  const toggle = (id: string) => update((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }))
  const remove = (id: string) => { update((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) })); if (id === editing?.id) setEditing(null) }
  const edit = (t: WorkTask) => { setDate(t.date); setEditing(t) }
  const list = data.tasks.filter((t) => t.date === date).sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'))
  const go = (n: number) => setDate(dayKey(addDays(keyToDate(date), n)))

  return (
    <>
      <div className="row">
        <button onClick={() => go(-1)}>‹</button>
        <strong className="grow center">{dayLabel(keyToDate(date))}</strong>
        <button onClick={() => go(1)}>›</button>
      </div>
      <TaskForm key={editing?.id ?? 'new'} date={date} setDate={setDate} editing={editing ?? undefined} onDone={() => setEditing(null)} />
      {list.length ? (
        <ul className="tasks">
          {list.map((t) => (
            <li key={t.id}>
              <button className="link" onClick={() => toggle(t.id)}>{t.done ? '✅' : '⬜'}</button>
              <span className="grow" onClick={() => edit(t)}>
                {t.start && <small className="muted">{t.start}{t.end ? `–${t.end}` : ''}{duree(t.start, t.end) ? ` · ${duree(t.start, t.end)}` : ''} </small>}
                {t.text}
                {t.note && <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{t.note}</small>}
              </span>
              <button className="link" onClick={() => edit(t)}>✏️</button>
              <button className="link danger" onClick={() => remove(t.id)}>✕</button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Aucune tâche ce jour‑là.</Empty>
      )}
    </>
  )
}
