// « Aujourd'hui, je mettrais » : une tenue selon la météo et ce qui n'a pas été mis depuis longtemps, avec un
// parfum s'il n'est pas déjà noté. Dans Sneakers et tenues, et le matin sur l'accueil.
import { useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useToday } from '../clock'
import { outfit, wearName } from '../wardrobe'
import { toggleWorn, wornOn } from '../perfumes/log'
import { rankPerfumes } from '../perfumes/suggest'
import { useDayPlan } from '../perfumes/useDayPlan'
import { WEAR_KINDS } from './WearForm'

/** `instead` : à montrer s'il n'y a pas assez de pièces pour une tenue ; `onDone` : tenue notée */
export function OutfitPick({ instead, onDone }: { instead?: ReactNode; onDone?: () => void }) {
  const { data, update } = useStore()
  const day = useToday()
  const [turn, setTurn] = useState(0)
  const plan = useDayPlan()
  const look = outfit(data.wears, data.wearLog, day, { max: plan.temp, rain: plan.rain }, turn)
  if (look.length < 2) return instead
  const scents = wornOn(data.perfumeLog, day) ? [] : rankPerfumes(data.perfumes.filter((p) => p.list === 'collection' && !p.finished), data.perfumeLog, day, plan)
  const scent = scents[turn % Math.min(scents.length, 5)]
  const wear = () => { onDone?.(); update((d) => ({
    ...d, wearLog: look.reduce((log, x) => toggleWorn(log, day, x.w.id), d.wearLog),
    perfumeLog: scent ? toggleWorn(d.perfumeLog, day, scent.p.id) : d.perfumeLog,
  }), scent ? 'Tenue et parfum notés' : 'Tenue notée') }
  return (
    <section className="card pick" key={turn}>
      <small>Aujourd’hui, je mettrais{plan.temp !== undefined && ` (${Math.round(plan.temp)}°${plan.rain ? ', pluie' : ''})`}</small>
      <ul className="look">
        {look.map(({ w, why }) => <li key={w.id}><span aria-hidden="true">{WEAR_KINDS.find(([k]) => k === w.kind)![1].split(' ')[0]}</span><span><b>{wearName(w)}</b>{why && <small>{why}</small>}</span></li>)}
        {scent && <li><span aria-hidden="true">🌸</span><span><b>{scent.p.name}</b><small>{scent.why}</small></span></li>}
      </ul>
      <div className="row">
        <button type="button" className="primary grow" onClick={wear}>Je mets ça</button>
        <button type="button" onClick={() => setTurn(turn + 1)}>🎲 Une autre</button>
      </div>
    </section>
  )
}
