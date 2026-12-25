import { createContext, useContext, useState, type ReactNode } from 'react'
import { Sheet } from './Sheet'
import { ErrorBoundary } from './ErrorBoundary'
import { useStore } from './store'
import { useNav } from './nav'
import { today } from './dates'
import { TaskForm } from './forms/TaskForm'
import { EventForm } from './forms/EventForm'
import { MeetingForm } from './forms/MeetingForm'
import { parseMeetingItemId } from './work'
import { findEvent } from './repeat'
import { paperOf } from './pense'
import { ticketOf } from './tickets'
import { opening, type Touched } from './opening'
import { TicketForm } from './forms/TicketForm'
import { PaperForm } from './forms/PenseForms'

// ---------------------------------------------------------------------------
// Éditeur d'élément : affiche la feuille du bas, et sait quelle fiche va avec un id
// d'agenda (tâche Travail, événement perso, réunion, papier, billet).
// ---------------------------------------------------------------------------

import { ADD_ACTIONS, type NewKind, type Preset } from './addActions'
export type { NewKind }
type Open = { id: string } | { kind: NewKind; date: string; preset?: Preset } | null

interface ItemEditor {
  /** Toucher une ligne : ce que ça fait (règle dans `opening`), ou undefined = rien à ouvrir, la ligne n'est pas un bouton */
  tap: (i: Touched) => (() => void) | undefined
  /** Ouvrir la fiche d'un élément connu par son id d'agenda */
  open: (id: string) => void
  create: (kind: NewKind, date?: string, preset?: Preset) => void
}

const Ctx = createContext<ItemEditor | null>(null)

export function ItemEditorProvider({ children }: { children: ReactNode }) {
  const { data } = useStore()
  const { openSection } = useNav()
  const [cur, setCur] = useState<Open>(null)
  const [date, setDate] = useState(today())
  const close = () => setCur(null)
  const api: ItemEditor = {
    open: (id) => {
      const t = data.tasks.find((x) => x.id === id)
      if (t) setDate(t.date)
      setCur({ id })
    },
    create: (kind, d = today(), preset) => { setDate(d); setCur({ kind, date: d, preset }) },
    tap: (i) => {
      const o = opening(i)
      return o && (() => {
        if (o.to === 'fiche') api.open(o.id)
        else if (o.to === 'match') api.create('match', undefined, { event: o.id })
        else { close(); openSection(o.section, o.sub) }
      })
    },
  }
  const fiche = (id: string): ReactNode => {
    const task = data.tasks.find((t) => t.id === id)
    if (task) return <><h2>✓ Tâche</h2><TaskForm key={id} date={date} setDate={setDate} editing={task} onDone={close} /></>
    if (findEvent(data.events, id)) return <EventForm editing={id} onDone={close} />
    const m = parseMeetingItemId(id)
    if (m && data.work.meetings.some((x) => x.id === m.id)) return <MeetingForm key={id} meetingId={m.id} date={m.date} onDone={close} />
    const paper = paperOf(data.papers, id)
    if (paper) return <PaperForm key={id} editing={paper} onDone={close} />
    const ticket = ticketOf(data.tickets, id)
    return ticket ? <TicketForm key={id} editing={ticket} onDone={close} /> : null
  }
  const form = cur && ('kind' in cur ? ADD_ACTIONS[cur.kind].form({ date, setDate, close, preset: cur.preset }) : fiche(cur.id))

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
