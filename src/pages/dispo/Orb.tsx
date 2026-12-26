// Après le dernier jour du bandeau : la boule de cristal. On la frotte, la brume tourne, et l'avenir apparaît.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { nb } from '../../fun'
import { fortunes } from '../../games'
import { useTakeover } from './takeover'

const RUB = 1100 // px de doigt pour y voir clair

export function Orb({ nick, onClose }: { nick: string; onClose: () => void }) {
  const box = useTakeover()
  const ball = useRef<HTMLDivElement>(null)
  const hand = useRef<{ x: number; y: number } | undefined>(undefined)
  const rubbed = useRef(0)
  const [all] = useState(() => { const l = fortunes(nick), from = Math.floor(Math.random() * l.length); return [...l.slice(from), ...l.slice(0, from)] })
  const [n, setN] = useState(0)
  const [clear, setClear] = useState(false)
  const show = () => { const b = ball.current; if (!b) return; const k = Math.min(1, rubbed.current / RUB); b.style.setProperty('--k', k.toFixed(3)); b.style.setProperty('--turn', `${(rubbed.current * 0.5).toFixed(0)}deg`); if (k === 1) setClear(true) }
  useEffect(show, [])
  const rub = (e: PointerEvent) => {
    const a = hand.current
    if (!a || clear) return
    rubbed.current += Math.hypot(e.clientX - a.x, e.clientY - a.y); hand.current = { x: e.clientX, y: e.clientY }
    const r = ball.current!.getBoundingClientRect()
    ball.current!.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`); ball.current!.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`)
    show()
  }
  const again = () => { rubbed.current = 0; setClear(false); setN(n + 1); show() }
  return (
    <dialog ref={box} tabIndex={-1} className={`game plays orb${clear ? ' clear' : ''}`} aria-label="La boule de cristal" onClose={onClose}
      onPointerDown={(e) => { if (!(e.target as Element).closest('button')) hand.current = { x: e.clientX, y: e.clientY } }} onPointerMove={rub} onPointerUp={() => { hand.current = undefined }} onPointerCancel={() => { hand.current = undefined }}>
      <p className="game-top">La suite du calendrier</p>
      <div className="crystal"><div ref={ball} role="img" aria-label="Boule de cristal"><i /><i /><b>{all[n % all.length][0]}</b></div><span aria-hidden="true" /></div>
      <div className="game-msg"><p role="status">{clear ? nb(all[n % all.length][1]) : 'Frotte la boule.'}</p></div>
      <div className="game-acts">
        {clear ? <button type="button" className="primary" onClick={again}>Voir plus loin</button> : <button type="button" onClick={() => { rubbed.current = RUB; show() }}>Tricher</button>}
        <button type="button" className="link" onClick={onClose}>Revenir au présent</button>
      </div>
    </dialog>
  )
}
