// Six changements d'avis : la roue de la stratégie. Ses parts sont les créneaux entre lesquels la personne hésite ; on la lance, elle décide.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { PLANS, slice } from '../../games'
import { calm, useTakeover } from './takeover'

/** Un créneau essayé, et de quoi le reprendre */
export interface Plan { key: string; label: string; take: () => void }
const INKS = ['#d8121f', '#1b2240', '#e9ebf2', '#8d1019', '#2a4bc0', '#c9cddd'], R = 150

export function Wheel({ plans, onClose }: { plans: readonly Plan[]; onClose: () => void }) {
  const box = useTakeover()
  const wheel = useRef<SVGSVGElement>(null)
  const n = plans.length, part = 360 / n
  const s = useRef({ a: -part / 2, v: 0, raf: 0 }).current
  const hand = useRef<{ a: number; t: number } | undefined>(undefined)
  const [spinning, setSpinning] = useState(false)
  const [won, setWon] = useState<number>()
  const paint = () => { if (wheel.current) wheel.current.style.transform = `rotate(${s.a}deg)` }
  useEffect(() => { paint(); return () => cancelAnimationFrame(s.raf) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const spin = (v: number) => {
    if (spinning) return
    s.v = v; setSpinning(true); setWon(undefined)
    if (calm()) { s.a += v * 2 + Math.random() * 360; paint(); setSpinning(false); setWon(slice(s.a, n)); return }
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now
      s.v *= Math.exp(-0.85 * dt); s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), 26 * dt)
      s.a += s.v * dt; paint()
      if (Math.abs(s.v) < 4) { setSpinning(false); setWon(slice(s.a, n)); return }
      s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
  }
  const angle = (e: PointerEvent) => { const r = wheel.current!.parentElement!.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI }
  const down = (e: PointerEvent) => { if (spinning) return; e.currentTarget.setPointerCapture(e.pointerId); s.v = 0; hand.current = { a: angle(e), t: performance.now() } }
  const move = (e: PointerEvent) => {
    const h = hand.current
    if (!h) return
    const a = angle(e), now = performance.now(), d = ((a - h.a + 540) % 360) - 180
    s.a += d; s.v = s.v * 0.5 + 0.5 * (d / Math.max(6, now - h.t)) * 1000; paint()
    hand.current = { a, t: now }
  }
  /** Lancée au doigt : elle garde l'élan. Trop mou, ou juste touchée : elle part quand même */
  const up = () => { if (!hand.current) return; hand.current = undefined; const v = Math.abs(s.v) > 120 ? s.v : (s.v < 0 ? -1 : 1) * 60; spin(Math.sign(v) * Math.min(1900, Math.max(560, Math.abs(v)) + Math.random() * 380)) }
  const at = (deg: number, r: number) => `${(Math.sin((deg * Math.PI) / 180) * r).toFixed(1)} ${(-Math.cos((deg * Math.PI) / 180) * r).toFixed(1)}`
  return (
    <dialog ref={box} tabIndex={-1} className="game plays roue" aria-label="La roue de la stratégie" onClose={onClose}>
      <p className="game-top">Stratégie Ferrari</p>
      <div className="roue-in" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg ref={wheel} viewBox={`${-R - 6} ${-R - 6} ${2 * R + 12} ${2 * R + 12}`} aria-hidden="true">
          <circle r={R + 5} className="rim" />
          {plans.map((p, i) => (
            <g key={p.key} className={won === i ? 'won' : ''}>
              <path d={n === 1 ? `M0 ${-R}A${R} ${R} 0 1 1 -.1 ${-R}Z` : `M0 0L${at(i * part, R)}A${R} ${R} 0 ${part > 180 ? 1 : 0} 1 ${at((i + 1) * part, R)}Z`} fill={INKS[i % INKS.length]} />
              <text transform={`rotate(${(i + 0.5) * part}) translate(0 ${-R * 0.66})`} fill={/e9|c9/.test(INKS[i % INKS.length]) ? '#141722' : '#fff'}>{PLANS[i]}</text>
            </g>
          ))}
          <circle r="24" className="hub" />
        </svg>
        <i className="arrow" aria-hidden="true" />
      </div>
      <div className="game-msg" role="status">{won !== undefined && !spinning ? <><b>Plan {PLANS[won]}</b><p>{plans[won].label}</p></> : <p>{spinning ? 'Le stand réfléchit…' : 'Lance la roue : elle choisit pour toi.'}</p>}</div>
      <div className="game-acts">
        {won !== undefined && !spinning ? <button type="button" className="primary" onClick={() => { plans[won].take(); onClose() }}>Prendre ce créneau</button> : <button type="button" disabled={spinning} onClick={() => spin(900 + Math.random() * 700)}>Lancer</button>}
        <button type="button" className="link" onClick={onClose}>Continuer à hésiter</button>
      </div>
    </dialog>
  )
}
