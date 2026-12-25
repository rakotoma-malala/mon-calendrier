// ---------------------------------------------------------------------------
// Actions d'ajout : la seule liste qui dit quels boutons « ajouter » existent,
// où ils s'affichent (feuille « Ajouter », calendrier) et quel formulaire chacun ouvre.
// Un nouveau bouton = une ligne ici.
// ---------------------------------------------------------------------------
import type { ReactNode } from 'react'
import type { Repeat } from './types'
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
export interface Preset { title?: string; time?: string; end?: string; allDay?: boolean; lastDay?: string; repeat?: Repeat; amount?: number; income?: boolean; /** Dette : avec qui, dans quel sens ; `title` = pour quoi */ who?: string; mine?: boolean; /** Compte à rebours coché */ countdown?: boolean; /** Match à pronostiquer ou à montrer, ou élément d'agenda à envoyer à l'iPhone */ event?: string }
export interface FormProps { date: string; setDate: (d: string) => void; close: () => void; preset?: Preset }
interface AddAction {
  icon: string
  label: string
  color: string
  /** `home` : en grand dans la feuille « Ajouter » ; `calendar` : sous le jour choisi ; vide = ouverte autrement */
  on: ('home' | 'calendar')[]
  form: (p: FormProps) => ReactNode
}

export const ADD_ACTIONS = {
  tache: { icon: '✓', label: 'Tâche', color: '#8d8d86', on: ['home', 'calendar'], form: ({ date, setDate, close, preset }) => <TaskForm pickDate preset={preset} date={date} setDate={setDate} onDone={close} /> },
  perso: { icon: '🙋', label: 'Perso', color: '#30a46c', on: ['home', 'calendar'], form: ({ date, close, preset }) => <EventForm editing={null} date={date} preset={preset} onDone={close} /> },
  conges: { icon: '🌴', label: 'Congé', color: '#f5a524', on: ['home', 'calendar'], form: ({ date, close }) => <><h2>🌴 Poser des congés</h2><LeaveRange date={date} onDone={close} /><Bridges short /></> },
  depense: { icon: '💸', label: 'Dépense', color: '#0090ff', on: ['home'], form: ({ date, close, preset }) => <QuickTx date={date} preset={preset} onDone={close} /> },
  parfum: { icon: '🌸', label: 'Parfum', color: '#d6409f', on: ['home'], form: ({ close }) => <><h2>🌸 Parfum du jour</h2><PerfumeOfDay onDone={close} /></> },
  plus: { icon: '＋', label: 'Ajouter', color: '#46a2b8', on: [], form: ({ date }) => <More date={date} /> },
  tenue: { icon: '👟', label: 'Tenue du jour', color: '#6a5cf0', on: [], form: ({ close }) => <OutfitPick onDone={close} /> },
  achat: { icon: '🛒', label: 'Courses', color: '#7cb518', on: [], form: () => <QuickShop /> },
  fait: { icon: '⏳', label: 'C’est fait', color: '#46a2b8', on: [], form: () => <QuickDone /> },
  refaire: { icon: '⏳', label: 'À refaire', color: '#46a2b8', on: [], form: ({ close }) => <ChoreForm onDone={close} /> },
  cadeau: { icon: '🎁', label: 'Cadeau', color: '#46a2b8', on: [], form: ({ close }) => <GiftForm onDone={close} /> },
  dette: { icon: '🤝', label: 'Dette', color: '#46a2b8', on: [], form: ({ date, close, preset }) => <DebtForm preset={preset && { who: preset.who ?? '', amount: preset.amount ?? 0, mine: !!preset.mine, what: preset.title, date }} onDone={close} /> },
  papier: { icon: '📄', label: 'Papier', color: '#46a2b8', on: [], form: ({ close }) => <PaperForm onDone={close} /> },
  lieu: { icon: '🍽️', label: 'Lieu', color: '#ad7f58', on: [], form: ({ close }) => <PlaceForm onDone={close} /> },
  envie: { icon: '💭', label: 'Envie', color: '#46a2b8', on: [], form: ({ close }) => <WishForm onDone={close} /> },
  valise: { icon: '🧳', label: 'Voyage', color: '#46a2b8', on: [], form: ({ close }) => <TripForm onDone={close} /> },
  compte: { icon: '⏱️', label: 'Compte à rebours', color: '#30a46c', on: [], form: ({ date, close }) => <><h2>⏱️ Compte à rebours</h2><EventForm editing={null} date={date} preset={{ countdown: true }} onDone={close} /></> },
  billet: { icon: '🎟️', label: 'Billet', color: '#46a2b8', on: [], form: ({ close }) => <TicketForm onDone={close} /> },
  sondage: { icon: '🗳️', label: 'Sondage', color: '#30a46c', on: [], form: () => <PollForm /> },
  mot: { icon: '📝', label: 'Mot du jour', color: '#46a2b8', on: [], form: ({ close }) => <DiaryForm onDone={close} /> },
  libre: { icon: '💬', label: 'Libre quand ?', color: '#30a46c', on: [], form: () => <FreeSheet /> },
  semaine: { icon: '🗓️', label: 'Ma semaine', color: '#8e4ec6', on: [], form: ({ close }) => <WeekSheet onDone={close} /> },
  prono: { icon: '🔮', label: 'Prono', color: '#8e4ec6', on: [], form: ({ close, preset }) => <PredictForm id={preset?.event} onDone={close} /> },
  soir: { icon: '🎲', label: 'Ce soir', color: '#8e4ec6', on: [], form: ({ close }) => <Tonight onDone={close} /> },
  meteo: { icon: '⛅', label: 'Météo', color: '#0090ff', on: [], form: () => <WeatherSheet /> },
  accueil: { icon: '⚙️', label: 'Personnaliser l’accueil', color: '#8d8d86', on: [], form: ({ close }) => <HomeSettings close={close} /> },
  livree: { icon: '🏎️', label: 'Ta livrée', color: '#e5484d', on: [], form: ({ close }) => <LiveryPick onDone={close} /> },
  story: { icon: '📸', label: 'Ta story du jour', color: '#d6409f', on: [], form: () => <StorySheet /> },
  match: { icon: '🏟️', label: 'Match à venir', color: '#3e63dd', on: [], form: ({ close, preset }) => <MatchSheet id={preset?.event ?? ''} onDone={close} /> },
  iphone: { icon: '📅', label: 'Calendrier de l’iPhone', color: '#e5484d', on: [], form: ({ close, preset }) => <ToCalendar id={preset?.event ?? ''} onDone={close} /> },
  partage: { icon: '🔗', label: 'Partage', color: '#3e63dd', on: [], form: () => <ShareSettings /> },
} satisfies Record<string, AddAction>

export type NewKind = keyof typeof ADD_ACTIONS
export const actionsFor = (where: 'home' | 'calendar') =>
  (Object.entries(ADD_ACTIONS) as [NewKind, AddAction][]).filter(([, a]) => a.on.includes(where))
