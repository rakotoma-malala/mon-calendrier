import { QuickAdd } from '../QuickAdd'
import { useState } from 'react'
import Fil from './home/Fil'
import Cartes from './home/Cartes'
import Journee from './home/Journee'
import { LiveBoard } from './home/LiveBoard'
import { Radio } from './home/Radio'
import { WeatherChip } from './home/WeatherChip'
import { Shortcuts } from './home/Shortcuts'
import { Reminders } from './home/Reminders'
import { Countdowns } from './home/Countdowns'
import { PronoCard } from './Pronos'
import { YearCard } from './YearRecap'
import { TicketsToday } from './Tickets'
import { TrophyCard } from './Trophies'
import { WeekCard } from '../forms/WeekSheet'
import { PollsWaiting } from '../forms/PollForm'
import { Souvenir } from './home/Souvenir'
import { BackupReminder } from '../BackupReminder'
import { RequestsBanner } from '../RequestsBanner'
import { useStore } from '../store'
import { specialDay } from '../special'
import { useToday } from '../clock'
import { keyToDate } from '../dates'

const VIEWS = [
  { id: 'fil', label: 'Fil', el: <Fil /> },
  { id: 'cartes', label: 'Cartes', el: <Cartes /> },
  { id: 'journee', label: 'Journée', el: <Journee /> },
] as const
type ViewId = (typeof VIEWS)[number]['id']
const KEY = 'mon-calendrier:vue-accueil'

export default function Home() {
  const [view, setView] = useState<ViewId>(() => {
    const v = localStorage.getItem(KEY)
    return VIEWS.some((x) => x.id === v) ? (v as ViewId) : 'fil'
  })
  const { sports } = useStore()
  const day = useToday()
  const d = keyToDate(day)
  const special = specialDay(day, sports)
  const choose = (v: ViewId) => {
    setView(v)
    localStorage.setItem(KEY, v)
  }

  return (
    <>
      <header className={`home-head${special ? ` special ${special.kind}` : ''}`}>
        <div>
          <h1 className="home-h1">{d.toLocaleDateString('fr-FR', { weekday: 'long' })} <b>{d.getDate()}</b></h1>
          <div className="home-sub"><p className="home-date">{d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p><WeatherChip day={day} /></div>
        </div>
        <Radio day={day} special={special} />
        <div className="seg" role="tablist" aria-label="Vue de l’accueil">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={v.id === view} className={v.id === view ? 'on' : ''} onClick={() => choose(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </header>
      <LiveBoard />
      <TicketsToday />
      <TrophyCard />
      <YearCard />
      <WeekCard />
      <PronoCard />
      <BackupReminder />
      <RequestsBanner />
      <PollsWaiting />
      <QuickAdd where="home" />
      <Shortcuts />
      <Countdowns />
      <Reminders />
      <Souvenir />
      {VIEWS.find((v) => v.id === view)!.el}
    </>
  )
}
