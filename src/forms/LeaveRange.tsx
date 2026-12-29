import { useState } from 'react'
import { useWork } from '../useWork'
import { Choice, Stepper } from '../components'
import { today } from '../dates'
import { costLabel, daysText, HALF_LABEL, leaveBalances, leavePeriods, planCount, planLabel, planLeave, wishOf, withStatus, type Half, type Holiday, type LeaveWish } from '../work'

const HALVES: ['all' | Half, string][] = [['all', 'Journée'], ['am', 'Matin'], ['pm', 'Après-midi']]
const s = (n: number) => (n >= 2 ? 's' : '')

/** Poser des congés, une journée ou une demi-journée : RTT d'abord, puis congés, sauf si on choisit combien de RTT. Rouvert sur des vacances déjà posées, il les modifie */
export function LeaveRange({ date, onDone }: { date?: string; onDone?: () => void }) {
  const [w, set] = useWork()
  const [first] = useState(() => { const d = date ?? today(), h = leavePeriods(w, d).find((x) => x.from <= d); return { from: h?.from ?? d, to: h?.to ?? d } })
  const [from, setFrom] = useState(first.from)
  const [to, setTo] = useState(first.to)
  /** Ce qu'on vient de toucher ; sinon ce qui est déjà posé là, sinon ce que l'app propose */
  const [mine, setMine] = useState<LeaveWish>()
  const move = (f: string, t: string) => { setFrom(f); setTo(t); setMine(undefined) }

  const valid = !!from && !!to && to >= from, known = valid ? wishOf(w, from, to) : undefined, wish = mine ?? known
  const plan = valid ? planLeave(w, from, to, wish) : {}, days = Object.keys(plan), one = days.length === 1
  const { rtt, cp } = planCount(plan), total = rtt + cp, label = planLabel(plan)
  const kind = rtt === total ? 'rtt' : cp === total ? 'conge' : 'both'
  // Au retour : avec les droits gagnés d'ici là
  const day = today(), last = days.at(-1) ?? day, after = leaveBalances(withStatus(w, plan), last > day ? last : day)
  const cpLabel = (n: number) => `${daysText(n)} jour${s(n)} de congés`, rttLeft = after.rtt.prevu, cpLeft = after.cp.prevu
  const lack = [rtt > 0 && rttLeft < 0 && `${daysText(-rttLeft)} RTT`, cp > 0 && cpLeft < 0 && cpLabel(-cpLeft)].filter(Boolean).join(' et ')

  const save = (p: typeof plan, said: string) => { set((x) => withStatus(x, p), said); onDone?.() }
  const annuler = () => { set((x) => withStatus(x, Object.fromEntries(days.map((k) => [k, 'bureau' as const]))), 'Remis au travail'); onDone?.() }
  return (
    <div className="card stack">
      <div className="stack">
        <label className="grow">Du <input type="date" value={from} onChange={(e) => move(e.target.value, to < e.target.value ? e.target.value : to)} /></label>
        <label className="grow">Au <input type="date" value={to} min={from} onChange={(e) => move(from, e.target.value)} /></label>
      </div>
      {one && <Choice options={HALVES} value={wish?.half ?? 'all'} onChange={(h) => setMine(h === 'all' ? {} : { half: h })} />}
      {one ? (
        <Choice options={[['rtt', 'RTT'], ['conge', 'Congé'], ...(total === 1 ? [['both', 'Moitié-moitié'] as ['both', string]] : [])]} value={kind}
          onChange={(k) => setMine({ half: wish?.half, rtt: k === 'rtt' ? total : k === 'conge' ? 0 : total / 2 })} />
      ) : days.length > 1 && (
        <div className="stepper-line"><span>Dont RTT</span><Stepper label="RTT" value={rtt} max={total} step={0.5} onChange={(n) => setMine({ rtt: n })} /></div>
      )}
      <small className="muted">
        {label || 'Aucun jour ouvré sur cette plage'}
        {label && !lack && <span className="block">Après ça, il te reste {cpLabel(cpLeft)} et {daysText(rttLeft)} RTT.</span>}
      </small>
      {lack && <small className="danger">Il te manquera {lack} à cette date.</small>}
      <div className="row">
        <button className="grow primary" disabled={!label} onClick={() => save(plan, known ? 'Congés modifiés' : `${daysText(total)} jour${s(total)} posé${s(total)}`)}>{known ? 'Enregistrer' : '🌴 Poser'}</button>
        <button className="link" disabled={!label} onClick={annuler}>Remettre au travail</button>
      </div>
    </div>
  )
}

const short = (k: string) => new Date(`${k}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
/** « Du 21 déc. au 31 déc. », « Le 4 janv. l’après-midi » */
export const leaveWhen = (h: Holiday) => (h.from === h.to ? `Le ${short(h.from)}${h.half ? ` ${HALF_LABEL[h.half]}` : ''}` : `Du ${short(h.from)} au ${short(h.to)}`)

/** Ce qui est posé et pas fini : toucher pour changer les dates ou la part de RTT */
export function LeaveList({ onOpen }: { onOpen: (day: string) => void }) {
  const [w] = useWork()
  const list = leavePeriods(w, today())
  return list.length > 0 && (
    <ul className="tasks">
      {list.map((h) => (
        <li key={h.from} className="taps">
          <span className="grow"><button type="button" className="tap" onClick={() => onOpen(h.from)}>🌴 {leaveWhen(h)}</button><small className="muted block">{costLabel(h)}</small></span>
        </li>
      ))}
    </ul>
  )
}
