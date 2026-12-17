// Choisir le parfum du jour : depuis la page Parfums et depuis l'accueil (bouton 🌸).
import { today } from '../dates'
import { useStore } from '../store'
import type { Perfume } from '../types'

/** Suggestion simple : saison actuelle + parfum le moins porté récemment */
export function suggest(all: Perfume[], log: Record<string, string>) {
  const m = new Date().getMonth()
  const season = ['Hiver', 'Hiver', 'Printemps', 'Printemps', 'Printemps', 'Été', 'Été', 'Été', 'Automne', 'Automne', 'Automne', 'Hiver'][m]
  const lastWorn = (id: string) => Object.entries(log).filter(([, v]) => v === id).map(([k]) => k).sort().pop() ?? ''
  return [...all]
    .sort((a, b) => Number(b.seasons.includes(season)) - Number(a.seasons.includes(season)) || lastWorn(a.id).localeCompare(lastWorn(b.id)))[0]
}

/** Note le parfum porté un jour donné ('aucun' = pas de parfum) */
export function useWear() {
  const { update } = useStore()
  return (id: string, day = today()) => update((d) => ({ ...d, perfumeLog: { ...d.perfumeLog, [day]: id } }))
}

export function PerfumeOfDay({ onDone }: { onDone?: () => void }) {
  const { data } = useStore()
  const wear = useWear()
  const collection = data.perfumes.filter((p) => p.list === 'collection' && !p.finished)
  const todayId = data.perfumeLog[today()]
  const tip = suggest(collection, data.perfumeLog)
  const pick = (id: string) => { wear(id); onDone?.() }
  if (!collection.length) return <p className="empty">Ajoute d’abord tes parfums dans Sections › Parfums › « Ma collection ».</p>
  return (
    <>
      {!todayId && tip && <p className="muted">💡 Suggestion du jour : <b>{tip.name}</b> (de saison, et pas porté depuis un moment)</p>}
      <div className="chips wrap">
        <button className={todayId === 'aucun' ? 'on' : ''} onClick={() => pick('aucun')}>🚫 Aucun</button>
        {collection.map((p) => <button key={p.id} className={p.id === todayId ? 'on' : ''} onClick={() => pick(p.id)}>{p.name}</button>)}
      </div>
    </>
  )
}
