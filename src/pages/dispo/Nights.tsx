// Les nuits à part : la page éteinte qu'on éclaire au doigt (de 2 h à 5 h), et le feu d'artifice du 1er janvier.
import { useEffect, useRef } from 'react'
import { calm, screenCanvas } from './takeover'

/** Tout est noir sauf autour du doigt. La page dessous marche toujours ; un bouton rallume. */
export function Lamp({ onOff }: { onOff: () => void }) {
  const dark = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const at = (x: number, y: number) => { dark.current?.style.setProperty('--x', `${x}px`); dark.current?.style.setProperty('--y', `${y}px`) }
    // Le toucher et la souris : `pointermove` s'arrête dès que la page défile, pas `touchmove`
    const finger = (e: TouchEvent) => at(e.touches[0].clientX, e.touches[0].clientY), mouse = (e: PointerEvent) => at(e.clientX, e.clientY)
    addEventListener('touchstart', finger, { passive: true }); addEventListener('touchmove', finger, { passive: true }); addEventListener('pointermove', mouse)
    return () => { removeEventListener('touchstart', finger); removeEventListener('touchmove', finger); removeEventListener('pointermove', mouse) }
  }, [])
  return (
    <div className="lamp" ref={dark}>
      <p role="status"><span>Tout le monde dort. Éclaire avec ton doigt.</span><button type="button" onClick={onOff}>Rallumer</button></p>
    </div>
  )
}

const LONG = 7200, GOLD = ['#ffd37a', '#ff6b6b', '#8fbcff', '#fff', '#7be0a9', '#cfa6ff']
interface Spark { x: number; y: number; vx: number; vy: number; born: number; life: number; color: string }
/** Le ciel s'assombrit, l'année s'écrit, les fusées éclatent ; toucher l'écran arrête tout */
export function Fireworks({ year, onEnd }: { year: number; onEnd: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => {
    const stop = () => end.current(), t = setTimeout(stop, LONG)
    addEventListener('pointerdown', stop, { once: true })
    const off = () => { clearTimeout(t); removeEventListener('pointerdown', stop) }
    if (calm()) return off
    const { x: c, w, h } = screenCanvas(canvas.current!)
    let sparks: Spark[] = [], raf = 0, t0 = 0, last = 0, next = 300
    const boom = (now: number) => {
      const x = w * (0.15 + Math.random() * 0.7), y = h * (0.12 + Math.random() * 0.42), color = GOLD[Math.floor(Math.random() * GOLD.length)], n = 54, power = 130 + Math.random() * 110
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, v = power * (0.55 + Math.random() * 0.45); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: now, life: 1100 + Math.random() * 700, color: Math.random() < 0.15 ? '#fff' : color }) }
    }
    const frame = (now: number) => {
      t0 ||= now; last ||= now
      const t = now - t0, dt = Math.min(0.05, (now - last) / 1000); last = now
      if (t > next && t < LONG - 1700) { boom(now); next = t + 180 + Math.random() * 420 }
      // Traînées : l'image précédente s'efface peu à peu
      c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1; c.fillStyle = 'rgb(0 0 0 / .16)'; c.fillRect(0, 0, w, h)
      c.globalCompositeOperation = 'source-over'
      sparks = sparks.filter((s) => now - s.born < s.life)
      for (const s of sparks) {
        s.vx *= 1 - 1.6 * dt; s.vy = s.vy * (1 - 1.6 * dt) + 70 * dt; s.x += s.vx * dt; s.y += s.vy * dt
        c.globalAlpha = 1 - (now - s.born) / s.life; c.fillStyle = s.color
        c.beginPath(); c.arc(s.x, s.y, 1.9, 0, 7); c.fill()
      }
      if (t < LONG) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { off(); cancelAnimationFrame(raf) }
  }, [])
  return <div className="fireworks" aria-hidden="true"><canvas ref={canvas} /><b>{year}</b></div>
}
