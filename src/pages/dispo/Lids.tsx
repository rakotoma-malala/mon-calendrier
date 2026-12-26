// « Flemme » : les paupières de la page tombent. On les relève au doigt, elles retombent ; à la fin, c'est le sommeil qui gagne.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { calm, useTakeover } from './takeover'

const LINES = ['Reste avec nous.', 'Encore cinq minutes…', 'Juste fermer les yeux, pas dormir.', 'Là, c’est dormir.']

export function Lids({ onClose }: { onClose: () => void }) {
  const box = useTakeover()
  /** 1 : yeux grands ouverts, 0 : fermés */
  const s = useRef({ open: 1, v: 0, lifts: 0, shut: 0, raf: 0 }).current
  const hand = useRef<{ y: number; low: boolean } | undefined>(undefined)
  const [n, setN] = useState(0)
  const [asleep, setAsleep] = useState(false)
  const paint = () => box.current?.style.setProperty('--open', s.open.toFixed(3))

  useEffect(() => {
    if (calm()) { s.open = 0; paint(); setAsleep(true); return }
    let last = performance.now(), wait = 700
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now
      if ((wait -= dt * 1000) > 0) { s.raf = requestAnimationFrame(tick); return }
      if (!hand.current) {
        // De plus en plus lourdes, avec de petits sursauts
        s.v += (-(0.5 + s.lifts * 0.35) + Math.sin(now / 260) * 0.35 - s.v * 1.2) * dt * 1.6
        s.open = Math.min(1, s.open + s.v * dt)
      }
      if (s.open <= 0) { s.open = 0; s.v = 0; s.shut += dt } else s.shut = 0
      paint()
      if (s.shut > 0.9) return setAsleep(true)
      s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(s.raf)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const lift = (d: number) => { s.open = Math.max(0, Math.min(1, s.open + d)); s.v = Math.max(0, d * 3); paint() }
  const down = (e: PointerEvent) => { if (asleep || (e.target as Element).closest('button')) return; hand.current = { y: e.clientY, low: e.clientY > innerHeight / 2 }; if (s.open < 0.6) { s.lifts++; setN(s.lifts) } lift(0.06) }
  const move = (e: PointerEvent) => { const h = hand.current; if (!h) return; lift(((h.low ? e.clientY - h.y : h.y - e.clientY) / innerHeight) * 2.6); h.y = e.clientY }
  const up = () => { if (hand.current) s.v = 0.5; hand.current = undefined }
  return (
    <dialog ref={box} tabIndex={-1} className={`lids${asleep ? ' asleep' : ''}`} aria-label="La flemme" onClose={onClose} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <i className="lid" aria-hidden="true" />
      <p role="status">{asleep ? <><b>Zzz</b><span>La page dort. C’est toi qui as commencé.</span></> : n > 0 && <span>{LINES[Math.min(n, LINES.length) - 1]}</span>}</p>
      <button type="button" onClick={onClose}>{asleep ? 'Réveiller la page' : 'Boire un café'}</button>
    </dialog>
  )
}
