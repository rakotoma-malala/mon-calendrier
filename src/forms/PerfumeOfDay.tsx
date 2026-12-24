// Choisir le(s) parfum(s) du jour : depuis la page Parfums et depuis l'accueil (bouton 🌸).
// Plusieurs parfums = layering. Journal lu et écrit via `src/perfumes/log.ts`.
import { useState } from 'react'
import { today } from '../dates'
import { useAgenda } from '../useAgenda'
import { statusOf } from '../work'
import { findEvent } from '../repeat'
import { useWeather } from '../useWeather'
import { another, rankPerfumes } from '../perfumes/suggest'
import { useStore } from '../store'
import type { Perfume } from '../types'
import { setNone, toggleWorn, wornOn } from '../perfumes/log'

/** « Je mets quoi aujourd'hui ? » : une proposition avec sa raison, et un tirage au sort si elle ne plaît pas */
function Suggestion({ collection, onWear }: { collection: Perfume[]; onWear: (id: string) => void }) {
  const { data } = useStore()
  const agenda = useAgenda()
  const day = today()
  const d = agenda.day(day)
  const temp = useWeather().weather?.days.find((x) => x.day === day)?.max
  const out = d.events.find((i) => i.section === 'sorties' && new Date(i.start).getHours() >= 17 && !agenda.isOver(i))
  const ranked = rankPerfumes(collection, data.perfumeLog, day, {
    office: statusOf(data.work, day) === 'bureau', evening: out?.title, date: !!out && !!findEvent(data.events, out.id)?.event.rdv, temp,
  })
  const [seen, setSeen] = useState<string[]>([])
  const cur = ranked.find((x) => x.p.id === seen.at(-1)) ?? ranked[0]
  if (!cur) return null
  return (
    <section className="card pick" key={cur.p.id}>
      <small>Aujourd’hui, je mettrais</small>
      <strong>{cur.p.name}</strong>
      <span className="muted">{[cur.p.brand, cur.why].filter(Boolean).join(' · ')}</span>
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
  if (!collection.length) return <p className="empty">Ajoute d’abord tes parfums dans Sections › Parfums › « Ma collection ».</p>
  return (
    <>
      {worn === undefined && <Suggestion collection={collection} onWear={(id) => { toggle(id); onDone?.() }} />}
      <p className="muted">{worn === undefined ? 'Ou choisis toi-même (plusieurs = layering) :' : 'Touche un parfum, puis d’autres pour un layering.'}</p>
      <div className="chips wrap">
        <button className={worn?.length === 0 ? 'on' : ''} onClick={none}>🚫 Aucun</button>
        {collection.map((p) => <button key={p.id} className={worn?.includes(p.id) ? 'on' : ''} onClick={() => toggle(p.id)}>{p.name}</button>)}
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
