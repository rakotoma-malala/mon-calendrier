import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from './store'
import { TaskForm } from './pages/Travail'
import { EventForm } from './pages/Sorties'

/** Titre d'un élément d'agenda ; pour une tâche Travail : case à cocher en un toucher, et toucher le titre pour la modifier */
export function TaskTitle({ id, title, emoji }: { id: string; title: string; emoji?: string }) {
  const { data, update } = useStore()
  const [open, setOpen] = useState(false)
  const t = data.tasks.find((x) => x.id === id)
  const [date, setDate] = useState(t?.date ?? '')
  if (!t) {
    const isEvent = data.events.some((e) => e.id === id)
    const label = <>{emoji ? `${emoji} ` : ''}{title}</>
    if (!isEvent) return label
    return (
      <>
        <span onClick={(e) => (e.stopPropagation(), setOpen(true))}>{label}</span>
        {open && createPortal(
          <div className="sheet-bg" onClick={(e) => (e.stopPropagation(), setOpen(false))}>
            <div className="sheet" onClick={(e) => e.stopPropagation()}>
              <EventForm editing={id} onDone={() => setOpen(false)} />
            </div>
          </div>,
          document.body,
        )}
      </>
    )
  }
  const toggle = () => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }))
  return (
    <>
      <button className="link check" onClick={(e) => (e.stopPropagation(), toggle())}>{t.done ? '✅' : '⬜'}</button>{' '}
      <span onClick={(e) => (e.stopPropagation(), setDate(t.date), setOpen(true))}>{title.replace(/^[✅⬜] /u, '')}</span>
      {open && createPortal(
        <div className="sheet-bg" onClick={(e) => (e.stopPropagation(), setOpen(false))}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <TaskForm compact date={date} setDate={setDate} editing={t} onDone={() => setOpen(false)} />
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
