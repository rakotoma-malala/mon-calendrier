// Récap › Mon année : les affiches en grille, et le bouton pour les revoir une par une.
import { useState } from 'react'
import { useStore } from '../store'
import { Icon } from '../icons'
import { Empty } from '../components'
import { useToday } from '../clock'
import { yearSeason, yearToTell } from '../monthRecap'
import { useYearPosters, YearStory } from './YearStory'

export default function YearRecap() {
  const day = useToday(), now = Number(day.slice(0, 4))
  const [year, setYear] = useState(() => yearToTell(day))
  const [open, setOpen] = useState(false)
  const posters = useYearPosters(year)
  return (
    <>
      <div className="row month-nav">
        <button className="round" aria-label="Année précédente" onClick={() => setYear(year - 1)}><Icon name="left" /></button>
        <strong className="grow center">{year}{year === now && <small className="muted"> · en cours</small>}</strong>
        <button className="round" aria-label="Année suivante" disabled={year >= now} onClick={() => setYear(year + 1)}><Icon name="right" /></button>
      </div>
      {posters.length ? <>
        <button className="add-wide primary" onClick={() => setOpen(true)}>▶ Lancer le bilan {year}</button>
        <div className="month">{posters.map((x) => <section key={x.k} className="month-card" style={{ '--c': x.c } as React.CSSProperties}><small>{x.title}</small><b>{x.big}</b>{x.text && <p>{x.text}</p>}</section>)}</div>
      </> : <Empty>Rien de noté en {year}.</Empty>}
      {open && <YearStory year={year} posters={posters} onClose={() => setOpen(false)} />}
    </>
  )
}

/** Invitation sur l'accueil, fin décembre et début janvier, jusqu'à ce que le bilan soit regardé */
export function YearCard() {
  const { data } = useStore()
  const day = useToday(), year = yearToTell(day)
  return yearSeason(day) && data.yearSeen !== year ? <Invite year={year} /> : null
}

function Invite({ year }: { year: number }) {
  const { update } = useStore()
  const [open, setOpen] = useState(false)
  const posters = useYearPosters(year)
  if (posters.length < 3) return null
  return (
    <>
      <button type="button" className="board year-card" onClick={() => setOpen(true)}>
        <span className="board-in"><span className="board-text"><span className="board-kicker">🏁 Ton bilan est prêt</span><strong>Ton année {year} en {posters.length} affiches</strong></span><b className="board-time">▶</b></span>
      </button>
      {open && <YearStory year={year} posters={posters} onClose={() => { setOpen(false); update((d) => ({ ...d, yearSeen: year })) }} />}
    </>
  )
}
