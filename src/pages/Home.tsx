// Accueil : la date, une seule chose en très grand, de quoi noter, la journée, et ce qu'il y a à voir. Règles : `src/homeCards.ts`.
import { useMemo, useState } from 'react'
import Fil from './home/Fil'
import { LiveBoard } from './home/LiveBoard'
import { HomeHead } from './home/HomeHead'
import { NextUp, useNextUp } from './home/NextUp'
import { PhraseField } from './home/PhraseField'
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
import { useMinute, useToday } from '../clock'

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
  const day = useToday()
  const next = useNextUp(cards.top.some((c) => c.id !== 'demandes'))
  /** Ce qui tient le haut de l'écran quand ce n'est pas la prochaine chose */
  const hero = next === null ? cards.top.find((c) => c.id !== 'demandes') : undefined
  const show = (c: HomeCard) => {
    switch (c.id) {
      case 'direct': return <LiveBoard key={c.event.id} event={c.event} hero={c === hero} />
      case 'billet': return <TicketStub key={c.ticket.id} t={c.ticket} hero={c === hero} />
      case 'demandes': return <RequestsBanner key={c.id} />
      case 'prono': return <PronoCard key={c.id} next={c.next} done={c.done} />
      case 'tenue': return <Nudge key={c.id} title="Tu mets quoi aujourd’hui ?" detail="Voir la tenue proposée" onClick={() => create('tenue')} />
      case 'mot': return <DiaryCard key={c.id} />
      case 'semaine': return <WeekCard key={c.id} />
      case 'sondage': return <PollWaiting key={c.poll.id} p={c.poll} />
      case 'trophees': return <TrophyCard key={c.id} won={c.won} />
      case 'bilan': return <YearCard key={c.id} year={c.year} />
      case 'sauvegarde': return <BackupReminder key={c.id} onDone={() => saved((n) => n + 1)} />
      case 'rebours': return <Countdown key={c.event.id} event={c.event} left={c.left} />
      case 'serie': return <SeriesCard key={c.back?.id ?? c.id} back={c.back} watching={c.watching} />
      case 'courses': return <Nudge key={c.id} title={`${c.names.length} chose${c.names.length > 1 ? 's' : ''} à acheter`} detail={c.names.join(', ')} onClick={() => openSection('courses')} />
      case 'rappels': return <Reminders key={c.id} list={c.list} />
      case 'souvenir': return <Souvenir key={c.id} memory={c.memory} />
    }
  }
  /** Déjà dit en grand au-dessus : pas répété dans la journée */
  const said = [...(next ? [next.item.id] : []), ...[...cards.top, ...cards.wide].flatMap((c) => (c.id === 'billet' ? [`ticket-${c.ticket.id}`] : []))]

  return (
    <>
      <HomeHead day={day} />
      <NextUp next={next} />
      {cards.top.map(show)}
      {cards.phrase && <PhraseField />}
      <Fil said={said}>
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
