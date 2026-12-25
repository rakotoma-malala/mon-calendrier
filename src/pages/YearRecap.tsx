// Récap › Mon année : les affiches en grille, et le bouton pour les revoir une par une.
import { useState } from 'react'
import { useStore } from '../store'
import { Icon } from '../icons'
import { Empty, pressable } from '../components'
import { useToday } from '../clock'
import { yearToTell } from '../monthRecap'
import { useSharePoster, useYearPosters, YearStory } from './YearStory'

export default function YearRecap() {
  const day = useToday(), now = Number(day.slice(0, 4))
  const [year, setYear] = useState(() => yearToTell(day))
  /** Clé de l'affiche ouverte, '' = depuis le début */
  const [open, setOpen] = useState<string>()
  const posters = useYearPosters(year)
  const { share, sent, whole } = useSharePoster(year, posters)
  return (
    <>
      <div className="row month-nav">
        <button className="round" aria-label="Année précédente" onClick={() => setYear(year - 1)}><Icon name="left" /></button>
        <strong className="grow center">{year}{year === now && <small className="muted"> · en cours</small>}</strong>
        <button className="round" aria-label="Année suivante" disabled={year >= now} onClick={() => setYear(year + 1)}><Icon name="right" /></button>
      </div>
      {posters.length ? <>
        <button className="add-wide primary" onClick={() => setOpen('')}>▶ Lancer le bilan {year}</button>
        {whole && <button type="button" className="add-wide" onClick={() => void share()}>Partager mon année en image</button>}
        {sent && <p className="muted center" role="status">{sent.msg}</p>}
        <div className="month">{posters.map((x) => <section key={x.k} className="month-card" style={{ '--c': x.c } as React.CSSProperties} onClick={() => setOpen(x.k)} {...pressable(() => setOpen(x.k))}><small>{x.title}</small><b>{x.big}</b>{x.text && <p>{x.text}</p>}</section>)}</div>
      </> : <Empty>Rien de noté en {year}.</Empty>}
      {open !== undefined && <YearStory year={year} posters={posters} from={open} onClose={() => setOpen(undefined)} />}
    </>
  )
}

/** Invitation sur l'accueil (`homeCards`), si l'année a de quoi raconter */
export function YearCard({ year }: { year: number }) {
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
