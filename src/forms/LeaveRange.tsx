import { useState } from 'react'
import { useWork } from '../useWork'
import { today } from '../dates'
import { planLeave } from '../work'

/** Poser une plage de congés : RTT d'abord, puis congés */
export function LeaveRange({ date, onDone }: { date?: string; onDone?: () => void }) {
  const [w, set] = useWork()
  const [from, setFrom] = useState(date ?? today())
  const [to, setTo] = useState(date ?? today())
  const plan = from && to && to >= from ? planLeave(w, from, to) : {}
  const n = Object.values(plan)
  const rtt = n.filter((x) => x === 'rtt').length
  const cp = n.length - rtt
  const poser = () => { set((x) => ({ ...x, days: { ...x.days, ...plan } })); onDone?.() }
  const annuler = () => { set((x) => {
    const days = { ...x.days }
    for (const k of Object.keys(plan)) delete days[k]
    return { ...x, days }
  }); onDone?.() }
  return (
    <div className="card stack">
      <div className="stack">
        <label className="grow">Du <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), to < e.target.value && setTo(e.target.value))} /></label>
        <label className="grow">Au <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <small className="muted">
        {n.length ? `${n.length} jour${n.length > 1 ? 's' : ''} ouvré${n.length > 1 ? 's' : ''} : ${[rtt && `${rtt} RTT`, cp && `${cp} congé${cp > 1 ? 's' : ''}`].filter(Boolean).join(' + ')}` : 'Aucun jour ouvré sur cette plage'}
      </small>
      <div className="row">
        <button className="grow" disabled={!n.length} onClick={poser}>🌴 Poser</button>
        <button className="link" disabled={!n.length} onClick={annuler}>Remettre au travail</button>
      </div>
    </div>
  )
}
