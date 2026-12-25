import { QuickAdd } from '../QuickAdd'
import { useMemo, useState } from 'react'
import Fil from './home/Fil'
import Cartes from './home/Cartes'
import Journee from './home/Journee'
import { LiveBoard } from './home/LiveBoard'
import { Radio } from './home/Radio'
import { WeatherChip } from './home/WeatherChip'
import { Shortcuts } from './home/Shortcuts'
import { NextUp } from './home/NextUp'
import { PhraseField } from './home/PhraseField'
import { DiaryCard } from '../forms/DiaryForm'
import { Reminders } from './home/Reminders'
import { Countdowns } from './home/Countdowns'
import { homeCards, type HomeCard } from '../homeCards'
import { PronoCard } from './Pronos'
import { YearCard } from './YearRecap'
import { TicketStub } from './Tickets'
import { TrophyCard } from './Trophies'
import { OutfitPick } from '../forms/OutfitPick'
import { useItemEditor } from '../ItemEditor'
import { Icon } from '../icons'
import { WeekCard } from '../forms/WeekSheet'
import { PollWaiting } from '../forms/PollForm'
import { Souvenir } from './home/Souvenir'
import { BackupReminder } from '../BackupReminder'
import { RequestsBanner } from '../RequestsBanner'
import { storage, useStore } from '../store'
import { useShare } from '../ShareProvider'
import { specialDay } from '../special'
import { useMinute, useToday } from '../clock'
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
  const { data, sports } = useStore()
  const { create } = useItemEditor()
  const asked = useShare().pending.length
  const minute = useMinute()
  const [, saved] = useState(0)
  const backup = { last: storage.lastExport, snoozed: storage.snoozedUntil }
  const cards = useMemo(() => homeCards({ data, sports, now: new Date(), asked, backup }), [data, sports, minute, asked, backup.last, backup.snoozed])
  const show = (c: HomeCard) => {
    switch (c.id) {
      case 'direct': return <LiveBoard key={c.event.id} event={c.event} />
      case 'billet': return <TicketStub key={c.ticket.id} t={c.ticket} />
      case 'demandes': return <RequestsBanner key={c.id} />
      case 'prono': return <PronoCard key={c.id} next={c.next} done={c.done} />
      case 'tenue': return <OutfitPick key={c.id} />
      case 'mot': return <DiaryCard key={c.id} />
      case 'semaine': return <WeekCard key={c.id} />
      case 'sondage': return <PollWaiting key={c.poll.id} p={c.poll} />
      case 'trophees': return <TrophyCard key={c.id} won={c.won} />
      case 'bilan': return <YearCard key={c.id} year={c.year} />
      case 'sauvegarde': return <BackupReminder key={c.id} onDone={() => saved((n) => n + 1)} />
      case 'rebours': return <Countdowns key={c.id} list={c.list} />
      case 'rappels': return <Reminders key={c.id} list={c.list} />
      case 'souvenir': return <Souvenir key={c.id} memory={c.memory} />
    }
  }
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
      <NextUp top />
      {cards.top.map(show)}
      {cards.phrase && <PhraseField />}
      <QuickAdd where="home" />
      <Shortcuts />
      {cards.below.map(show)}
      {VIEWS.find((v) => v.id === view)!.el}
      <button type="button" className="link customize" onClick={() => create('accueil')}><Icon name="gear" size={18} /> Personnaliser l’accueil</button>
    </>
  )
}
