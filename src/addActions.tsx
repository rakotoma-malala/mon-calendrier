// ---------------------------------------------------------------------------
// Actions d'ajout : la seule liste qui dit quels boutons « ajouter » existent,
// où ils s'affichent (feuille « Ajouter », calendrier) et quel formulaire chacun ouvre.
// Un nouveau bouton = une ligne ici.
// ---------------------------------------------------------------------------
import type { ReactNode } from 'react'
import type { Repeat } from './types'
import type { IconName } from './icons'
import { TaskForm } from './forms/TaskForm'
import { LeaveRange } from './forms/LeaveRange'
import { EventForm } from './forms/EventForm'
import { QuickTx } from './forms/TxForm'
import { PerfumeOfDay } from './forms/PerfumeOfDay'
import { ShareSettings } from './RequestsBanner'
import { Tonight } from './forms/Tonight'
import { WeatherSheet } from './forms/WeatherSheet'
import { More, QuickDone, QuickShop } from './forms/More'
import { ChoreForm, DebtForm, GiftForm, PaperForm } from './forms/PenseForms'
import { PlaceForm } from './forms/PlaceForm'
import { WishForm } from './forms/WishForm'
import { TripForm } from './forms/TripForm'
import { PredictForm } from './forms/PredictForm'
import { Bridges } from './forms/Bridges'
import { TicketForm } from './forms/TicketForm'
import { PollForm } from './forms/PollForm'
import { WeekSheet } from './forms/WeekSheet'
import { HomeSettings } from './forms/HomeSettings'
import { ToCalendar } from './forms/ToCalendar'
import { MatchSheet } from './forms/MatchSheet'
import { DiaryForm } from './forms/DiaryForm'
import { FreeSheet } from './forms/FreeSheet'
import { OutfitPick } from './forms/OutfitPick'
import { LiveryPick } from './forms/LiveryPick'
import { StorySheet } from './forms/StorySheet'

/** Valeurs proposées à l'ouverture (« On y va » d'un resto) */
export interface Preset { title?: string; time?: string; end?: string; allDay?: boolean; lastDay?: string; repeat?: Repeat; amount?: number; income?: boolean; /** Compte à rebours coché */ countdown?: boolean; /** Match à pronostiquer ou à montrer, ou élément d'agenda à envoyer à l'iPhone */ event?: string }
export interface FormProps { date: string; setDate: (d: string) => void; close: () => void; preset?: Preset }
interface AddAction {
  icon: IconName
  label: string
  /** `home` : en grand dans la feuille « Ajouter » ; `calendar` : sous le jour choisi ; vide = ouverte autrement */
  on: ('home' | 'calendar')[]
  form: (p: FormProps) => ReactNode
}

export const ADD_ACTIONS = {
  tache: { icon: 'fait', label: 'Tâche', on: ['home', 'calendar'], form: ({ date, setDate, close, preset }) => <TaskForm pickDate preset={preset} date={date} setDate={setDate} onDone={close} /> },
  perso: { icon: 'sorties', label: 'Perso', on: ['home', 'calendar'], form: ({ date, close, preset }) => <EventForm editing={null} date={date} preset={preset} onDone={close} /> },
  conges: { icon: 'conge', label: 'Congé', on: ['home', 'calendar'], form: ({ date, close }) => <><h2>Poser des congés</h2><LeaveRange date={date} onDone={close} /><Bridges short /></> },
  depense: { icon: 'depense', label: 'Dépense', on: ['home'], form: ({ date, close, preset }) => <QuickTx date={date} preset={preset} onDone={close} /> },
  parfum: { icon: 'parfum', label: 'Parfum', on: ['home'], form: ({ close }) => <><h2>Parfum du jour</h2><PerfumeOfDay onDone={close} /></> },
  plus: { icon: 'plus', label: 'Ajouter', on: [], form: ({ date }) => <More date={date} /> },
  tenue: { icon: 'style', label: 'Tenue du jour', on: [], form: ({ close }) => <OutfitPick onDone={close} /> },
  achat: { icon: 'courses', label: 'Courses', on: [], form: () => <QuickShop /> },
  fait: { icon: 'refaire', label: 'C’est fait', on: [], form: () => <QuickDone /> },
  refaire: { icon: 'refaire', label: 'À refaire', on: [], form: ({ close }) => <ChoreForm onDone={close} /> },
  cadeau: { icon: 'cadeau', label: 'Idée cadeau', on: [], form: ({ close }) => <GiftForm onDone={close} /> },
  dette: { icon: 'dette', label: 'Qui doit quoi', on: [], form: ({ close }) => <DebtForm onDone={close} /> },
  papier: { icon: 'papier', label: 'Papier', on: [], form: ({ close }) => <PaperForm onDone={close} /> },
  lieu: { icon: 'lieux', label: 'Resto, lieu', on: [], form: ({ close }) => <PlaceForm onDone={close} /> },
  envie: { icon: 'envie', label: 'Envie d’achat', on: [], form: ({ close }) => <WishForm onDone={close} /> },
  valise: { icon: 'valise', label: 'Voyage', on: [], form: ({ close }) => <TripForm onDone={close} /> },
  compte: { icon: 'compte', label: 'Compte à rebours', on: [], form: ({ date, close }) => <><h2>Compte à rebours</h2><EventForm editing={null} date={date} preset={{ countdown: true }} onDone={close} /></> },
  billet: { icon: 'billet', label: 'Billet', on: [], form: ({ close }) => <TicketForm onDone={close} /> },
  sondage: { icon: 'sondage', label: 'On se voit quand\u00a0?', on: [], form: () => <PollForm /> },
  mot: { icon: 'mot', label: 'Mot du jour', on: [], form: ({ close }) => <DiaryForm onDone={close} /> },
  libre: { icon: 'message', label: 'Libre quand\u00a0?', on: [], form: () => <FreeSheet /> },
  semaine: { icon: 'semaine', label: 'Ma semaine', on: [], form: ({ close }) => <WeekSheet onDone={close} /> },
  prono: { icon: 'prono', label: 'Prono', on: [], form: ({ close, preset }) => <PredictForm id={preset?.event} onDone={close} /> },
  soir: { icon: 'des', label: 'Ce soir\u00a0?', on: [], form: ({ close }) => <Tonight onDone={close} /> },
  meteo: { icon: 'meteo', label: 'Météo', on: [], form: () => <WeatherSheet /> },
  accueil: { icon: 'gear', label: 'Personnaliser l’accueil', on: [], form: ({ close }) => <HomeSettings close={close} /> },
  livree: { icon: 'brush', label: 'Ta livrée', on: [], form: ({ close }) => <LiveryPick onDone={close} /> },
  story: { icon: 'camera', label: 'Ta story du jour', on: [], form: () => <StorySheet /> },
  match: { icon: 'stade', label: 'Match à venir', on: [], form: ({ close, preset }) => <MatchSheet id={preset?.event ?? ''} onDone={close} /> },
  iphone: { icon: 'iphone', label: 'Calendrier de l’iPhone', on: [], form: ({ close, preset }) => <ToCalendar id={preset?.event ?? ''} onDone={close} /> },
  partage: { icon: 'link', label: 'Partage', on: [], form: () => <ShareSettings /> },
} satisfies Record<string, AddAction>

export type NewKind = keyof typeof ADD_ACTIONS
export const actionsFor = (where: 'home' | 'calendar') =>
  (Object.entries(ADD_ACTIONS) as [NewKind, AddAction][]).filter(([, a]) => a.on.includes(where))
