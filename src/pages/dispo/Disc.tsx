// « 2069 », « Chambre 140 »… : une platine. On fait tourner le disque au doigt ; chaque tour se vend, jusqu'au disque d'or, et au-delà.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { award, AWARDS, sold } from '../../games'
import { calm, useTakeover } from './takeover'

const fmt = new Intl.NumberFormat('fr-FR')

export function Disc({ onClose }: { onClose: () => void }) {
  const box = useTakeover()
  const plate = useRef<HTMLDivElement>(null)
  const s = useRef({ a: 0, v: 0, sum: 0, raf: 0 }).current
  const hand = useRef<{ a: number; t: number } | undefined>(undefined)
  const [sales, setSales] = useState(0)
  const best = award(sales), next = AWARDS.find((a) => a.at > sales)

  useEffect(() => () => cancelAnimationFrame(s.raf), [s])
  const turn = (d: number) => {
    s.a += d; s.sum += Math.abs(d)
    if (plate.current) plate.current.style.transform = `rotate(${s.a}deg)`
    setSales(sold(s.sum / 360))
  }
  const angle = (e: PointerEvent) => { const r = plate.current!.parentElement!.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI }
  const spin = () => {
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now
      s.v *= Math.exp(-0.75 * dt)
      if (hand.current || Math.abs(s.v) < 6) return
      turn(s.v * dt)
      s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
  }
  const down = (e: PointerEvent) => { if ((e.target as Element).closest('button')) return; cancelAnimationFrame(s.raf); hand.current = { a: angle(e), t: performance.now() }; s.v = 0; box.current?.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => {
    const h = hand.current
    if (!h) return
    const a = angle(e), now = performance.now(), d = ((a - h.a + 540) % 360) - 180
    turn(d)
    s.v = s.v * 0.6 + 0.4 * Math.max(-1500, Math.min(1500, (d / Math.max(6, now - h.t)) * 1000))
    hand.current = { a, t: now }
  }
  const up = () => { if (!hand.current) return; hand.current = undefined; if (!calm()) spin() }
  return (
    <dialog ref={box} tabIndex={-1} className={`game plays disc ${best?.id ?? ''}`} aria-label="La platine" onClose={onClose} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <p className="game-top">{best?.name ?? 'Chambre 140'}</p>
      <div className="deck">
        <div className="vinyl" ref={plate} aria-hidden="true"><svg viewBox="0 0 200 200"><circle className="wax" cx="100" cy="100" r="98" />{[88, 79, 70, 61, 52].map((r) => <circle key={r} className="groove" cx="100" cy="100" r={r} />)}<path className="shine" d="M100 100L68 7A98 98 0 0 1 118 4ZM100 100L132 193A98 98 0 0 1 82 196Z" /><circle className="tag" cx="100" cy="100" r="38" /><path id="tour" d="M100 72a28 28 0 1 1-.01 0" fill="none" /><text><textPath href="#tour" textLength="168">2069 · ÉNNA · TÉNÉBREUX · 140 ·</textPath></text><circle className="hole" cx="100" cy="100" r="5" /></svg></div>
        <i className="tonearm" aria-hidden="true" />
      </div>
      <div className="game-msg"><b>{fmt.format(sales)}</b><p role="status">{best ? best.line : sales ? 'exemplaires vendus' : 'Fais tourner.'}</p></div>
      <div className="game-acts">
        {next && sales > 0 && <p className="game-best">{next.name} à {fmt.format(next.at)}</p>}
        <button type="button" className="link" onClick={onClose}>Ranger le disque</button>
      </div>
    </dialog>
  )
}
