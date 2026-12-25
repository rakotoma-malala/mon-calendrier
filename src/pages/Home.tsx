// Accueil : la date, une seule grande carte, de quoi noter, la journée, et ce qu'il y a à voir. Règles : `src/homeCards.ts`.
import { useMemo, useState } from 'react'
import Fil from './home/Fil'
import { LiveBoard } from './home/LiveBoard'
import { Radio } from './home/Radio'
import { WeatherChip } from './home/WeatherChip'
import { NextUp } from './home/NextUp'
import { AddButton, PhraseField } from './home/PhraseField'
import { DiaryCard } from '../forms/DiaryForm'
import { Reminders } from './home/Reminders'
import { SeriesCard } from './home/SeriesCard'
import { Countdown } from './home/Countdown'
import { homeCards, type HomeCard } from '../homeCards'
import { PronoCard } from './Pronos'
import { YearCard } from './YearRecap'
import { TicketStub } from './Tickets'
import { TrophyCard } from './Trophies'
import { Nudge } from './home/Nudge'
import { useItemEditor } from '../ItemEditor'
import { Icon } from '../icons'
import { WeekCard } from '../forms/WeekSheet'
import { PollWaiting } from '../forms/PollForm'
import { Souvenir } from './home/Souvenir'
import { BackupReminder } from '../BackupReminder'
import { RequestsBanner } from '../RequestsBanner'
import { useNav } from '../nav'
import { storage, useStore } from '../store'
import { useShare } from '../ShareProvider'
import { specialDay } from '../special'
import { useMinute, useToday } from '../clock'
import { keyToDate } from '../dates'

/** Lignes de « À voir » montrées d'emblée ; le reste au toucher */
const FIRST = 3

export default function Home() {
  const [rest, setRest] = useState(false)
  const { data, sports } = useStore()
  const { create } = useItemEditor()
  const { openSection } = useNav()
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
      case 'tenue': return <Nudge key={c.id} icon="👟" title="Tu mets quoi aujourd’hui ?" detail="Voir la tenue proposée" onClick={() => create('tenue')} />
      case 'mot': return <DiaryCard key={c.id} />
      case 'semaine': return <WeekCard key={c.id} />
      case 'sondage': return <PollWaiting key={c.poll.id} p={c.poll} />
      case 'trophees': return <TrophyCard key={c.id} won={c.won} />
      case 'bilan': return <YearCard key={c.id} year={c.year} />
      case 'sauvegarde': return <BackupReminder key={c.id} onDone={() => saved((n) => n + 1)} />
      case 'rebours': return <Countdown key={c.event.id} event={c.event} left={c.left} />
      case 'serie': return <SeriesCard key={c.back?.id ?? c.id} back={c.back} watching={c.watching} />
      case 'courses': return <Nudge key={c.id} icon="🛒" title={`${c.names.length} chose${c.names.length > 1 ? 's' : ''} à acheter`} detail={c.names.join(', ')} onClick={() => openSection('courses')} />
      case 'rappels': return <Reminders key={c.id} list={c.list} />
      case 'souvenir': return <Souvenir key={c.id} memory={c.memory} />
    }
  }
  const day = useToday()
  const d = keyToDate(day)
  const special = specialDay(day, sports)

  return (
    <>
      <header className={`home-head${special ? ` special ${special.kind}` : ''}`}>
        <div>
          <h1 className="home-h1">{d.toLocaleDateString('fr-FR', { weekday: 'long' })} <b>{d.getDate()}</b></h1>
          <div className="home-sub"><p className="home-date">{d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p><WeatherChip day={day} /></div>
        </div>
        <Radio day={day} special={special} />
      </header>
      <NextUp second={cards.top.some((c) => c.id !== 'demandes')} />
      {cards.top.map(show)}
      {cards.phrase ? <PhraseField /> : <AddButton wide />}
      <Fil>
        {cards.wide.map(show)}
        {cards.below.length > 0 && (
          <section className="nudges">
            <h2>À voir</h2>
            <ul className="group-card">{cards.below.slice(0, rest ? undefined : FIRST).map(show)}</ul>
            {cards.below.length > FIRST && !rest && <button type="button" className="fil-week" onClick={() => setRest(true)}>Voir le reste</button>}
          </section>
        )}
      </Fil>
      <button type="button" className="link customize" onClick={() => create('accueil')}><Icon name="gear" size={18} /> Personnaliser l’accueil</button>
    </>
  )
}
