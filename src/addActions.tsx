// ---------------------------------------------------------------------------
// Actions d'ajout : la seule liste qui dit quels boutons « ajouter » existent,
// où ils s'affichent (accueil, calendrier) et quel formulaire chacun ouvre.
// Un nouveau bouton = une ligne ici.
// ---------------------------------------------------------------------------
import type { ReactNode } from 'react'
import { TaskForm } from './forms/TaskForm'
import { LeaveRange } from './forms/LeaveRange'
import { EventForm } from './forms/EventForm'
import { QuickTx } from './forms/TxForm'
import { PerfumeOfDay } from './forms/PerfumeOfDay'
import { ShareSettings } from './RequestsBanner'

export interface FormProps { date: string; setDate: (d: string) => void; close: () => void }
interface AddAction {
  icon: string
  label: string
  /** Rangées de boutons où l'action apparaît (absent = ouverte seulement par le code, ex. 🔗 du calendrier) */
  on: ('home' | 'calendar')[]
  form: (p: FormProps) => ReactNode
}

export const ADD_ACTIONS = {
  tache: { icon: '✓', label: 'Tâche', on: ['home', 'calendar'], form: ({ date, setDate, close }) => <TaskForm pickDate date={date} setDate={setDate} onDone={close} /> },
  perso: { icon: '🙋', label: 'Perso', on: ['home', 'calendar'], form: ({ date, close }) => <EventForm editing={null} date={date} onDone={close} /> },
  conges: { icon: '🌴', label: 'Congé', on: ['home', 'calendar'], form: ({ date, close }) => <LeaveRange date={date} onDone={close} /> },
  depense: { icon: '💸', label: 'Dépense', on: ['home'], form: ({ date, close }) => <QuickTx date={date} onDone={close} /> },
  parfum: { icon: '🌸', label: 'Parfum', on: ['home'], form: ({ close }) => <><h2>🌸 Parfum du jour</h2><PerfumeOfDay onDone={close} /></> },
  partage: { icon: '🔗', label: 'Partage', on: [], form: () => <ShareSettings /> },
} satisfies Record<string, AddAction>

export type NewKind = keyof typeof ADD_ACTIONS
export const actionsFor = (where: 'home' | 'calendar') =>
  (Object.entries(ADD_ACTIONS) as [NewKind, AddAction][]).filter(([, a]) => a.on.includes(where))
