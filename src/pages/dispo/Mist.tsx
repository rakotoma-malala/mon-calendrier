// « Parfum » : trois coups de spray, l'écran est couvert de buée. On l'essuie au doigt ; à moitié dégagée, elle s'évapore.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { calm, screenCanvas, useTakeover } from './takeover'

const BRUSH = 46, COLS = 12, ROWS = 24
const SPRAYS = [260, 520, 780], FULL = 1350 // ms

/** Luminosité de la page (0 noir → 1 blanc) : la buée reste un peu sombre la nuit */
const lightness = () => { const [r, g, b] = (getComputedStyle(document.documentElement).backgroundColor.match(/[\d.]+/g) ?? ['255', '255', '255']).map(Number); return (r + g + b) / 765 }

export function Mist({ onClose }: { onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useTakeover()
  const paint = useRef<ReturnType<typeof screenCanvas> | undefined>(undefined)
  const hand = useRef<{ x: number; y: number } | undefined>(undefined)
  const clean = useRef(new Set<number>()).current
  const drips = useRef(0)
  const [phase, setPhase] = useState<'spray' | 'wipe' | 'gone'>('spray')

  useEffect(() => {
    const p = paint.current = screenCanvas(canvas.current!), { x, w, h } = p
    const tint = lightness() > 0.5 ? '226 233 240' : '58 67 84'
    const veil = (a: number) => { x.fillStyle = `rgb(${tint} / ${a})`; x.fillRect(0, 0, w, h) }
    const drops = (n: number) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgb(255 255 255 / ${0.1 + Math.random() * 0.22})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.9, 0, 7); x.fill() } }
    if (calm()) { veil(0.95); drops(260); setPhase('wipe'); return }
    let raf = 0, t0 = 0, last = 0
    const frame = (now: number) => {
      t0 ||= now
      const t = now - t0
      for (const s of SPRAYS) {
        if (t < s || last > s + 340) continue
        const far = Math.min(1, (t - s) / 340) // le nuage avance
        for (let i = 0; i < 5; i++) {
          const d = far * Math.hypot(w, h) * (0.3 + Math.random() * 0.75), a = 2.1 + (Math.random() - 0.5) * 1.15, r = 26 + d * 0.22
          const cx = w - 74 + Math.cos(a) * d, cy = 118 + Math.sin(a) * d, g = x.createRadialGradient(cx, cy, 0, cx, cy, r)
          g.addColorStop(0, `rgb(${tint} / .42)`); g.addColorStop(1, `rgb(${tint} / 0)`)
          x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2)
        }
      }
      if (t > 420) veil(0.055)
      last = t
      if (t < FULL) return void (raf = requestAnimationFrame(frame))
      veil(0.55); drops(260); setPhase('wipe')
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(drips.current) }
  }, [])

  const rub = (e: PointerEvent) => {
    const a = hand.current, p = paint.current
    if (!a || !p || phase !== 'wipe') return
    const b = { x: e.clientX, y: e.clientY }, { x, w, h } = p
    x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'
    for (const [size, alpha] of [[BRUSH + 14, 0.4], [BRUSH, 1]] as const) {
      x.lineWidth = size; x.strokeStyle = `rgb(0 0 0 / ${alpha})`
      x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke()
    }
    x.globalCompositeOperation = 'source-over'
    // Surface dégagée, comptée sur une grille : relire les pixels de la toile serait lent
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12) + 1
    for (let i = 0; i <= n; i++) clean.add(Math.floor(((a.y + ((b.y - a.y) * i) / n) / h) * ROWS) * COLS + Math.floor(((a.x + ((b.x - a.x) * i) / n) / w) * COLS))
    hand.current = b
    if (clean.size > COLS * ROWS * 0.42) setPhase('gone')
  }
  /** Le doigt se lève : une goutte coule sous la trace */
  const drip = () => {
    const a = hand.current, p = paint.current
    hand.current = undefined
    if (!a || !p || calm()) return
    let y = a.y + BRUSH / 2 - 6
    const end = Math.min(p.h, y + 60 + Math.random() * 110)
    const step = () => {
      p.x.globalCompositeOperation = 'destination-out'
      p.x.beginPath(); p.x.arc(a.x, y, 3.2, 0, 7); p.x.fill()
      p.x.globalCompositeOperation = 'source-over'
      y += 2.2
      if (y < end) drips.current = requestAnimationFrame(step)
    }
    step()
  }
  useEffect(() => { if (phase === 'gone') { const t = setTimeout(onClose, 720); return () => clearTimeout(t) } }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <dialog ref={box} tabIndex={-1} className={`mist ${phase}`} aria-label="Buée de parfum" onClose={onClose}
      onPointerDown={(e) => { if ((e.target as Element).closest('button')) return; hand.current = { x: e.clientX, y: e.clientY }; rub(e) }} onPointerMove={rub} onPointerUp={drip} onPointerCancel={drip}>
      <canvas ref={canvas} aria-hidden="true" />
      <svg className="flacon" viewBox="0 0 64 104" aria-hidden="true">
        <path className="nozzle" d="M22 8h20v14H22z" /><path className="glass" d="M8 38q0-8 8-8h32q8 0 8 8v56q0 8-8 8H16q-8 0-8-8z" /><path className="juice" d="M13 58h38v35q0 4-4 4H17q-4 0-4-4z" /><path className="collar" d="M24 22h16v8H24z" /><path className="label" d="M20 64h24v18H20z" />
      </svg>
      {phase === 'wipe' && <p><span>Pschitt. Essuie la vitre.</span><button type="button" onClick={() => setPhase('gone')}>Aérer</button></p>}
    </dialog>
  )
}
