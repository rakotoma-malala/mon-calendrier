// Ponts à prendre : quels jours poser autour des fériés, et combien de repos ça donne.
import { useState } from 'react'
import { useToday } from '../clock'
import { addDays, dayKey, keyToDate } from '../dates'
import { bestBridge, bridges, restLabel, takeLabel, type Bridge } from '../bridges'
import { holidayOf, leaveBalances, planDays, withStatus } from '../work'
import { useWork } from '../useWork'

const s = (n: number) => (n > 1 ? 's' : '')

/** `short` : seulement les 2 meilleurs (feuille « Congé ») */
export function Bridges({ short }: { short?: boolean }) {
  const [w, set] = useWork()
  const [all, setAll] = useState(false)
  const day = useToday(), tomorrow = dayKey(addDays(keyToDate(day), 1))
  const list = bridges(w, tomorrow, dayKey(addDays(keyToDate(day), 390)))
  if (!list.length) return null
  const best = bestBridge(list)!
  const ranked = [...list].sort((a, b) => b.off / b.take.length - a.off / a.take.length || a.from.localeCompare(b.from))
  // Le meilleur en haut, puis dans l'ordre du calendrier
  const sorted = [best, ...list.filter((b) => b !== best)]
  const shown = short ? ranked.slice(0, 2) : all ? sorted : sorted.slice(0, 4)
  const take = (b: Bridge) => set((x) => withStatus(x, planDays(x, b.take)), `${b.take.length} jour${s(b.take.length)} posé${s(b.take.length)}`)
  /** « 3 RTT + 1 congé », et prévenir si les congés manquent à cette date */
  const cost = (b: Bridge) => {
    const plan = planDays(w, b.take), kinds = Object.values(plan), rtt = kinds.filter((k) => k === 'rtt').length, cp = kinds.length - rtt
    const short = cp ? leaveBalances(withStatus(w, plan), b.take.at(-1)!).cp.prevu : 0
    return { text: [rtt && `${rtt} RTT`, cp && `${cp} congé${s(cp)}`].filter(Boolean).join(' + '), short: short < 0 }
  }
  const { rtt } = leaveBalances(w, `${day.slice(0, 4)}-12-31`), lost = day.slice(5) >= '10-15' ? Math.floor(rtt.prevu) : 0
  return (
    <>
      <h2 className="day">🌉 {short ? 'Les meilleurs ponts' : 'Ponts à prendre'}</h2>
      {!short && lost > 0 && <p className="card bridge-lost">⏳ Il te reste {lost} RTT à poser avant le 1er janvier. Après, {lost > 1 ? 'ils sont perdus' : 'il est perdu'}.</p>}
      <ul className="tasks bridges">
        {shown.map((b) => {
          const c = cost(b)
          return (
            <li key={b.take.join()}>
              <span className="bridge-off"><b>{b.off}</b>jours</span>
              <span className="grow">
                <b>{b.holidays.map(holidayOf).join(' et ')}</b>{b === best && !short && <em className="pill">Le meilleur</em>}
                <small className="muted block">Pose {b.take.length === 1 ? 'le ' : ''}{takeLabel(b.take)} ({c.text})</small>
                <small className="muted block">Repos {restLabel(b)}</small>
                {c.short && <small className="danger block">Tu n’auras pas assez de congés à cette date.</small>}
              </span>
              <button type="button" className="do" onClick={() => take(b)}>Poser</button>
            </li>
          )
        })}
      </ul>
      {!short && !all && list.length > shown.length && <button type="button" className="add-wide" onClick={() => setAll(true)}>Voir les {list.length - shown.length} autres</button>}
    </>
  )
}
