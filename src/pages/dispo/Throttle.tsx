// « Vroum » : la ligne droite. On garde le doigt appuyé, les voyants du volant s'allument, la piste défile.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { drive, driveVerdict, gear, TOP_SPEED } from '../../games'
import { calm, useTakeover } from './takeover'

const LEDS = 15
interface Streak { a: number; d: number; s: number; w: number }
const streak = (d = Math.random()): Streak => ({ a: Math.random() * Math.PI * 2, d, s: 0.5 + Math.random(), w: 0.6 + Math.random() * 1.8 })

export function Throttle({ onClose }: { onClose: () => void }) {
  const box = useTakeover()
  const canvas = useRef<HTMLCanvasElement>(null)
  const s = useRef({ v: 0, gas: false, best: 0, raf: 0, last: 0, lines: Array.from({ length: 90 }, () => streak()) }).current
  const [v, setV] = useState(0)
  const [gas, setGas] = useState(false)
  const [end, setEnd] = useState<number>()

  const run = () => {
    if (s.raf) return
    const c = canvas.current!, dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, x = c.getContext('2d')!, still = calm()
    c.width = w * dpr; c.height = h * dpr; x.scale(dpr, dpr); s.last = 0
    const cy = h * 0.4, far = Math.hypot(w, h) * 0.62
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - (s.last || now)) / 1000); s.last = now
      s.v = drive(s.v, s.gas, dt); s.best = Math.max(s.best, s.v); setV(s.v)
      const k = s.v / TOP_SPEED
      x.clearRect(0, 0, w, h)
      if (!still) for (const l of s.lines) {
        l.d += dt * l.s * k * (0.35 + l.d * 2.6)
        if (l.d > 1) Object.assign(l, streak(0.02 + Math.random() * 0.1))
        const from = l.d * far, to = from + (6 + k * k * 190 * l.d), cos = Math.cos(l.a), sin = Math.sin(l.a)
        x.globalAlpha = Math.min(1, k * 2.4) * Math.min(1, l.d * 3); x.strokeStyle = l.w > 1.9 ? '#ff5a62' : '#cfe0ff'; x.lineWidth = l.w * (0.5 + l.d * 1.6)
        x.beginPath(); x.moveTo(w / 2 + cos * from, cy + sin * from); x.lineTo(w / 2 + cos * to, cy + sin * to); x.stroke()
      }
      if (!s.gas && s.v === 0) { s.raf = 0; if (s.best > 5) setEnd(s.best); return }
      s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
  }
  useEffect(() => () => { cancelAnimationFrame(s.raf); s.raf = 0 }, [s])
  const press = (e: PointerEvent) => { if ((e.target as Element).closest('button')) return; if (end) { s.best = 0; setEnd(undefined) } s.gas = true; setGas(true); run() }
  const lift = () => { s.gas = false; setGas(false) }
  const lit = Math.round((v / TOP_SPEED) * LEDS), top = v >= TOP_SPEED
  return (
    <dialog ref={box} tabIndex={-1} className={`game plays gas${gas ? ' on' : ''}${top ? ' top' : ''}`} aria-label="La ligne droite" onClose={onClose} onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' && !e.repeat && e.target === e.currentTarget) { e.preventDefault(); s.gas = true; setGas(true); run() } }} onKeyUp={(e) => { if (e.key === ' ') lift() }}>
      <canvas ref={canvas} aria-hidden="true" />
      <ol className="leds" aria-hidden="true">{Array.from({ length: LEDS }, (_, i) => <li key={i} className={i < lit ? 'on' : ''} />)}</ol>
      <div className="speed"><b>{Math.round(end ?? v)}</b><span>km/h</span><em aria-hidden="true">{gear(v)}</em></div>
      <div className="game-msg"><p role="status">{end !== undefined ? driveVerdict(end) : top ? 'À fond. Il n’y a plus rien après.' : gas ? (v > 200 ? 'DRS ouvert.' : 'Garde le pied dedans.') : 'Reste appuyé, n’importe où.'}</p></div>
      <div className="game-acts"><button type="button" className="link" onClick={onClose}>Rentrer au stand</button></div>
    </dialog>
  )
}
