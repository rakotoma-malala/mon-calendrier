import { createContext, useContext, useState, type ReactNode } from 'react'
import { Sheet } from './Sheet'
import { ErrorBoundary } from './ErrorBoundary'
import { useStore } from './store'
import { today } from './dates'
import { TaskForm } from './forms/TaskForm'
import { EventForm } from './forms/EventForm'
import { MeetingForm } from './forms/MeetingForm'
import { parseMeetingItemId } from './work'
import { findEvent } from './repeat'
import { paperOf } from './pense'
import { ticketOf } from './tickets'
import { TicketForm } from './forms/TicketForm'
import { PaperForm } from './forms/PenseForms'

// ---------------------------------------------------------------------------
// Éditeur d'élément : seul endroit qui sait quel formulaire ouvrir pour un id
// d'agenda (tâche Travail, événement perso, réunion, papier, billet) et qui affiche la feuille.
// ---------------------------------------------------------------------------

import { ADD_ACTIONS, type NewKind, type Preset } from './addActions'
export type { NewKind }
type Open = { id: string } | { kind: NewKind; date: string; preset?: Preset } | null

interface ItemEditor {
  /** L'élément peut-il être modifié (tâche, événement perso, réunion, papier, billet) ? */
  editable: (id: string) => boolean
  open: (id: string) => void
  create: (kind: NewKind, date?: string, preset?: Preset) => void
}

const Ctx = createContext<ItemEditor | null>(null)

export function ItemEditorProvider({ children }: { children: ReactNode }) {
  const { data } = useStore()
  const [cur, setCur] = useState<Open>(null)
  const [date, setDate] = useState(today())
  const task = cur && 'id' in cur ? data.tasks.find((t) => t.id === cur.id) : undefined
  const isEvent = (id: string) => !!findEvent(data.events, id)
  const meeting = (id: string) => {
    const p = parseMeetingItemId(id)
    return p && data.work.meetings.some((m) => m.id === p.id) ? p : null
  }
  const api: ItemEditor = {
    editable: (id) => isEvent(id) || !!paperOf(data.papers, id) || !!ticketOf(data.tickets, id) || !!meeting(id) || data.tasks.some((t) => t.id === id),
    open: (id) => {
      const t = data.tasks.find((x) => x.id === id)
      if (t) setDate(t.date)
      if (t || isEvent(id) || meeting(id) || paperOf(data.papers, id) || ticketOf(data.tickets, id)) setCur({ id })
    },
    create: (kind, d = today(), preset) => { setDate(d); setCur({ kind, date: d, preset }) },
  }
  const close = () => setCur(null)
  const form = !cur ? null
    : 'kind' in cur ? ADD_ACTIONS[cur.kind].form({ date, setDate, close, preset: cur.preset })
    : task ? <TaskForm key={task.id} compact date={date} setDate={setDate} editing={task} onDone={close} />
    : isEvent(cur.id) ? <EventForm editing={cur.id} onDone={close} />
    : meeting(cur.id) ? <MeetingForm key={cur.id} meetingId={meeting(cur.id)!.id} date={meeting(cur.id)!.date} onDone={close} />
    : paperOf(data.papers, cur.id) ? <PaperForm key={cur.id} editing={paperOf(data.papers, cur.id)} onDone={close} />
    : ticketOf(data.tickets, cur.id) ? <TicketForm key={cur.id} editing={ticketOf(data.tickets, cur.id)} onDone={close} />
    : null

  return (
    <Ctx.Provider value={api}>
      {children}
      {form && <Sheet key={cur && ('id' in cur ? cur.id : cur.kind)} onClose={close}><ErrorBoundary>{form}</ErrorBoundary></Sheet>}
    </Ctx.Provider>
  )
}

export function useItemEditor() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useItemEditor hors de ItemEditorProvider')
  return c
}
