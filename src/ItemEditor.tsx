import { createContext, useContext, useState, type ReactNode } from 'react'
import { Sheet } from './Sheet'
import { useStore } from './store'
import { today } from './dates'
import { TaskForm } from './forms/TaskForm'
import { LeaveRange } from './forms/LeaveRange'
import { EventForm } from './forms/EventForm'
import { MeetingForm } from './forms/MeetingForm'
import { QuickTx } from './forms/TxForm'
import { PerfumeOfDay } from './forms/PerfumeOfDay'
import { ShareSettings } from './RequestsBanner'
import { parseMeetingItemId } from './work'

// ---------------------------------------------------------------------------
// Éditeur d'élément : seul endroit qui sait quel formulaire ouvrir pour un id
// d'agenda (tâche Travail, événement perso) et qui affiche la feuille.
// ---------------------------------------------------------------------------

export type NewKind = 'tache' | 'perso' | 'conges' | 'depense' | 'parfum' | 'partage'
type Open = { id: string } | { kind: NewKind; date: string } | null

interface ItemEditor {
  /** L'élément peut-il être modifié (tâche ou événement perso) ? */
  editable: (id: string) => boolean
  open: (id: string) => void
  create: (kind: NewKind, date?: string) => void
}

const Ctx = createContext<ItemEditor | null>(null)

export function ItemEditorProvider({ children }: { children: ReactNode }) {
  const { data } = useStore()
  const [cur, setCur] = useState<Open>(null)
  const [date, setDate] = useState(today())
  const task = cur && 'id' in cur ? data.tasks.find((t) => t.id === cur.id) : undefined
  const isEvent = (id: string) => data.events.some((e) => e.id === id)
  const meeting = (id: string) => {
    const p = parseMeetingItemId(id)
    return p && data.work.meetings.some((m) => m.id === p.id) ? p : null
  }
  const api: ItemEditor = {
    editable: (id) => isEvent(id) || !!meeting(id) || data.tasks.some((t) => t.id === id),
    open: (id) => {
      const t = data.tasks.find((x) => x.id === id)
      if (t) setDate(t.date)
      if (t || isEvent(id) || meeting(id)) setCur({ id })
    },
    create: (kind, d = today()) => { setDate(d); setCur({ kind, date: d }) },
  }
  const close = () => setCur(null)
  const form = !cur ? null
    : 'kind' in cur ? cur.kind === 'partage' ? <ShareSettings /> : cur.kind === 'conges' ? <LeaveRange date={date} onDone={close} /> : cur.kind === 'depense' ? <QuickTx date={date} onDone={close} /> : cur.kind === 'parfum' ? <><h2>🌸 Parfum du jour</h2><PerfumeOfDay onDone={close} /></> : (cur.kind === 'perso' ? <EventForm editing={null} date={date} onDone={close} /> : <TaskForm pickDate date={date} setDate={setDate} onDone={close} />)
    : task ? <TaskForm key={task.id} compact date={date} setDate={setDate} editing={task} onDone={close} />
    : isEvent(cur.id) ? <EventForm editing={cur.id} onDone={close} />
    : meeting(cur.id) ? <MeetingForm key={cur.id} meetingId={meeting(cur.id)!.id} date={meeting(cur.id)!.date} onDone={close} />
    : null

  return (
    <Ctx.Provider value={api}>
      {children}
      {form && <Sheet key={cur && ('id' in cur ? cur.id : cur.kind)} onClose={close}>{form}</Sheet>}
    </Ctx.Provider>
  )
}

export function useItemEditor() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useItemEditor hors de ItemEditorProvider')
  return c
}
