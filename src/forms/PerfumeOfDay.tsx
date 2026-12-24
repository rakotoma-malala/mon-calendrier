// Choisir le(s) parfum(s) du jour : depuis la page Parfums et depuis l'accueil (bouton 🌸).
// Plusieurs parfums = layering. Journal lu et écrit via `src/perfumes/log.ts`.
import { today } from '../dates'
import { useStore } from '../store'
import type { Perfume } from '../types'
import { lastWorn, seasonOf, setNone, toggleWorn, wornOn, type Log } from '../perfumes/log'

/** Suggestion simple : saison actuelle + parfum le moins porté récemment */
export function suggest(all: Perfume[], log: Log) {
  const season = seasonOf(today())
  return [...all]
    .sort((a, b) => Number(b.seasons.includes(season)) - Number(a.seasons.includes(season)) || lastWorn(log, a.id).localeCompare(lastWorn(log, b.id)))[0]
}

export function PerfumeOfDay({ onDone }: { onDone?: () => void }) {
  const { data, update } = useStore()
  const day = today()
  const collection = data.perfumes.filter((p) => p.list === 'collection' && !p.finished)
  const worn = wornOn(data.perfumeLog, day)
  const tip = suggest(collection, data.perfumeLog)
  const toggle = (id: string) => update((d) => ({ ...d, perfumeLog: toggleWorn(d.perfumeLog, day, id) }))
  const none = () => { update((d) => ({ ...d, perfumeLog: setNone(d.perfumeLog, day) })); onDone?.() }
  if (!collection.length) return <p className="empty">Ajoute d’abord tes parfums dans Sections › Parfums › « Ma collection ».</p>
  return (
    <>
      {worn === undefined && tip && <p className="muted">💡 Suggestion du jour : <b>{tip.name}</b> (de saison, et pas porté depuis un moment)</p>}
      <p className="muted">Touche un parfum, puis d’autres pour un layering.</p>
      <div className="chips wrap">
        <button className={worn?.length === 0 ? 'on' : ''} onClick={none}>🚫 Aucun</button>
        {collection.map((p) => <button key={p.id} className={worn?.includes(p.id) ? 'on' : ''} onClick={() => toggle(p.id)}>{p.name}</button>)}
      </div>
      {worn && worn.length > 1 && <p className="muted">🧪 Layering : {worn.map((id) => data.perfumes.find((p) => p.id === id)?.name ?? '?').join(' + ')}</p>}
      {onDone && worn && worn.length > 0 && <button className="add-wide primary" onClick={onDone}>C’est bon</button>}
    </>
  )
}
