import { useState } from 'react'
import { useWork } from '../useWork'
import { today } from '../dates'
import { planLabel, planLeave, withStatus } from '../work'

/** Poser une plage de congés : RTT d'abord, puis congés */
export function LeaveRange({ date, onDone }: { date?: string; onDone?: () => void }) {
  const [w, set] = useWork()
  const [from, setFrom] = useState(date ?? today())
  const [to, setTo] = useState(date ?? today())
  const plan = from && to && to >= from ? planLeave(w, from, to) : {}
  const label = planLabel(plan)
  const poser = () => { set((x) => withStatus(x, plan)); onDone?.() }
  const annuler = () => { set((x) => withStatus(x, Object.fromEntries(Object.keys(plan).map((k) => [k, 'bureau' as const])))); onDone?.() }
  return (
    <div className="card stack">
      <div className="stack">
        <label className="grow">Du <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), to < e.target.value && setTo(e.target.value))} /></label>
        <label className="grow">Au <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <small className="muted">
        {label || 'Aucun jour ouvré sur cette plage'}
      </small>
      <div className="row">
        <button className="grow primary" disabled={!label} onClick={poser}>🌴 Poser</button>
        <button className="link" disabled={!label} onClick={annuler}>Remettre au travail</button>
      </div>
    </div>
  )
}
