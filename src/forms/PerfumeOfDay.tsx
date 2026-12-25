// Choisir le(s) parfum(s) du jour : depuis la page Parfums et depuis le bouton « + » de l'accueil.
// Plusieurs parfums = layering. Journal lu et écrit via `src/perfumes/log.ts`.
import { useState } from 'react'
import { Art } from '../art/Art'
import { nb } from '../fun'
import { flacon } from '../art/flacon'
import { today } from '../dates'
import { useDayPlan } from '../perfumes/useDayPlan'
import { another, rankPerfumes } from '../perfumes/suggest'
import { useStore } from '../store'
import type { Perfume } from '../types'
import { setNone, toggleWorn, wornOn } from '../perfumes/log'

/** « Je mets quoi aujourd'hui ? » : une proposition avec sa raison, et un tirage au sort si elle ne plaît pas */
function Suggestion({ collection, onWear }: { collection: Perfume[]; onWear: (id: string) => void }) {
  const { data } = useStore()
  const ranked = rankPerfumes(collection, data.perfumeLog, today(), useDayPlan())
  const [seen, setSeen] = useState<string[]>([])
  const cur = ranked.find((x) => x.p.id === seen.at(-1)) ?? ranked[0]
  if (!cur) return null
  return (
    <section className="card pick" key={cur.p.id}>
      <div className="pick-art">
        <span><small>Aujourd’hui, je mettrais</small><strong>{cur.p.name}</strong><span className="muted">{nb([cur.p.brand, cur.why].filter(Boolean).join(' · '))}</span></span>
        <Art of={flacon(cur.p)} />
      </div>
      <div className="row">
        <button type="button" className="primary grow" onClick={() => onWear(cur.p.id)}>Je le mets</button>
        {ranked.length > 1 && <button type="button" onClick={() => setSeen([...(seen.length ? seen : [cur.p.id]), another(ranked, seen.length ? seen : [cur.p.id])!.p.id])}>🎲 Un autre</button>}
      </div>
    </section>
  )
}

export function PerfumeOfDay({ onDone }: { onDone?: () => void }) {
  const { data, update } = useStore()
  const day = today()
  const collection = data.perfumes.filter((p) => p.list === 'collection' && !p.finished)
  const worn = wornOn(data.perfumeLog, day)
  const toggle = (id: string) => update((d) => ({ ...d, perfumeLog: toggleWorn(d.perfumeLog, day, id) }))
  const said = data.compliments[day] ?? 0
  const compliment = (n: number) => update((d) => { const { [day]: old = 0, ...rest } = d.compliments; return { ...d, compliments: old + n > 0 ? { ...rest, [day]: old + n } : rest } })
  const none = () => { update((d) => ({ ...d, perfumeLog: setNone(d.perfumeLog, day) })); onDone?.() }
  // D'abord ceux d'aujourd'hui, puis les plus indiqués ; l'ordre est fixé à l'ouverture, rien ne bouge sous le doigt
  const plan = useDayPlan()
  const [order] = useState(() => new Map([...(worn ?? []), ...rankPerfumes(collection, data.perfumeLog, day, plan).map((x) => x.p.id)].map((id, i) => [id, i] as const).reverse()))
  const [all, setAll] = useState(false)
  const sorted = [...collection].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999))
  const shown = all ? sorted : sorted.slice(0, 8), hidden = sorted.length - shown.length
  if (!collection.length) return <p className="empty">Ajoute d’abord tes parfums dans Garage › Parfums › « Ma collection ».</p>
  return (
    <>
      {worn === undefined && <Suggestion collection={collection} onWear={(id) => { toggle(id); onDone?.() }} />}
      <p className="muted">{worn === undefined ? 'Ou choisis toi-même (plusieurs = layering)\u00a0:' : 'Touche un parfum, puis d’autres pour un layering.'}</p>
      <ul className="bottles">
        {shown.map((p) => { const on = !!worn?.includes(p.id); return <li key={p.id}><button type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(p.id)}><Art of={flacon(p)} /><span>{p.name}</span></button></li> })}
      </ul>
      <div className="row two">
        {hidden > 0 && <button type="button" onClick={() => setAll(true)}>Voir le reste ({hidden})</button>}
        <button type="button" className={worn?.length === 0 ? 'chosen' : ''} aria-pressed={worn?.length === 0} onClick={none}>🚫 Aucun</button>
      </div>
      {worn && worn.length > 1 && <p className="muted">🧪 Layering : {worn.map((id) => data.perfumes.find((p) => p.id === id)?.name ?? '?').join(' + ')}</p>}
      {worn && worn.length > 0 && (
        <div className="row compliment">
          <button type="button" className="grow" onClick={() => compliment(1)}>💬 On m’a dit que je sens bon{said > 0 && <b> · {said}</b>}</button>
          {said > 0 && <button type="button" aria-label="Enlever un compliment" onClick={() => compliment(-1)}>−1</button>}
        </div>
      )}
      {onDone && worn && worn.length > 0 && <button className="add-wide primary" onClick={onDone}>C’est bon</button>}
    </>
  )
}
