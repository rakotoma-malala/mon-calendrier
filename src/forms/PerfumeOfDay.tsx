// Choisir le(s) parfum(s) du jour : depuis la page Parfums et depuis le bouton « + » de l'accueil.
// Plusieurs parfums = layering. Journal lu et écrit via `src/perfumes/log.ts`.
import { useState } from 'react'
import { today } from '../dates'
import { useDayPlan } from '../perfumes/useDayPlan'
import { another, rankPerfumes } from '../perfumes/suggest'
import { useStore } from '../store'
import type { Perfume } from '../types'
import { frequency, setNone, toggleWorn, wornOn } from '../perfumes/log'
import { Art } from '../art/Art'
import { flacon } from '../art/flacon'
import { Icon } from '../icons'

/** Parfums montrés d'emblée : les plus portés ; le reste au toucher */
const FIRST = 8

/** « Je mets quoi aujourd'hui ? » : une proposition avec sa raison, et un tirage au sort si elle ne plaît pas */
function Suggestion({ collection, onWear }: { collection: Perfume[]; onWear: (id: string) => void }) {
  const { data } = useStore()
  const ranked = rankPerfumes(collection, data.perfumeLog, today(), useDayPlan())
  const [seen, setSeen] = useState<string[]>([])
  const cur = ranked.find((x) => x.p.id === seen.at(-1)) ?? ranked[0]
  if (!cur) return null
  return (
    <section className="card pick" key={cur.p.id}>
      <div className="pick-what">
        <span className="thumb big"><Art of={flacon(cur.p)} /></span>
        <p><small>Aujourd’hui, je mettrais</small><strong>{cur.p.name}</strong><span className="muted">{[cur.p.brand, cur.why].filter(Boolean).join(' · ')}</span></p>
      </div>
      <div className="row">
        <button type="button" className="primary grow" onClick={() => onWear(cur.p.id)}>Je le mets</button>
        {ranked.length > 1 && <button type="button" onClick={() => setSeen([...(seen.length ? seen : [cur.p.id]), another(ranked, seen.length ? seen : [cur.p.id])!.p.id])}>Un autre</button>}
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
  // Ordre figé à l'ouverture : le parfum touché ne change pas de place sous le doigt
  const [usual] = useState(() => frequency(data.perfumeLog).map((x) => x.id))
  const [all, setAll] = useState(false)
  const rank = (id: string) => (usual.includes(id) ? usual.indexOf(id) : usual.length)
  const shown = all ? collection : [...collection].sort((a, b) => rank(a.id) - rank(b.id)).filter((p, i) => i < FIRST || worn?.includes(p.id))
  const compliment = (n: number) => update((d) => { const { [day]: old = 0, ...rest } = d.compliments; return { ...d, compliments: old + n > 0 ? { ...rest, [day]: old + n } : rest } })
  const none = () => { update((d) => ({ ...d, perfumeLog: setNone(d.perfumeLog, day) })); onDone?.() }
  if (!collection.length) return <p className="empty">Ajoute d’abord tes parfums dans Garage › Parfums › « Ma collection ».</p>
  return (
    <>
      {worn === undefined && <Suggestion collection={collection} onWear={(id) => { toggle(id); onDone?.() }} />}
      <p className="muted">{worn === undefined ? 'Ou choisis toi-même, plusieurs pour un layering.' : 'Touche un parfum, puis d’autres pour un layering.'}</p>
      <ul className="flasks">
        {shown.map((p) => {
          const on = !!worn?.includes(p.id), art = flacon(p)
          return <li key={p.id}><button type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(p.id)}><span className="shelf-spot"><Art of={art} style={{ '--k': art.scale }} />{on && <Icon name="check" size={16} />}</span><span className="shelf-name">{p.name}</span></button></li>
        })}
      </ul>
      <div className="row two">
        {shown.length < collection.length && <button type="button" onClick={() => setAll(true)}>Voir les {collection.length}</button>}
        <button type="button" aria-pressed={worn?.length === 0} onClick={none}>{worn?.length === 0 ? 'Aucun aujourd’hui' : 'Aucun'}</button>
      </div>
      {worn && worn.length > 1 && <p className="muted">Layering : {worn.map((id) => data.perfumes.find((p) => p.id === id)?.name ?? '?').join(' + ')}</p>}
      {worn && worn.length > 0 && (
        <div className="row compliment">
          <button type="button" className="grow" onClick={() => compliment(1)}>On m’a dit que je sens bon{said > 0 && <b> · {said}</b>}</button>
          {said > 0 && <button type="button" aria-label="Enlever un compliment" onClick={() => compliment(-1)}>−1</button>}
        </div>
      )}
      {onDone && worn && worn.length > 0 && <button className="add-wide primary" onClick={onDone}>C’est bon</button>}
    </>
  )
}
