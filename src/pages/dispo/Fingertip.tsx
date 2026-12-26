// Pendant quelques secondes, le doigt laisse quelque chose derrière lui : poudre magique, fumée, or.
// Une première traînée part toute seule, pour montrer que l'écran répond ; la page reste utilisable dessous.
import { useEffect, useRef } from 'react'
import { calm, emojiStamp, hiddenNow, screenCanvas } from './takeover'

/** magic : étincelles, et un appui sort quelque chose du chapeau · smoke : fumigène · gold : étoiles filantes */
export interface Finger { kind: 'magic' | 'smoke' | 'gold'; colors: readonly string[] }
const LIFE = 11000, AFTER = 4500, MOST = 24000 // ms : sans y toucher, après le dernier doigt, au plus
const HAT = ['🐇', '🕊️', '🎩', '🃏', '💐', '🪙', '🐸']

interface Grain { x: number; y: number; vx: number; vy: number; g: number; born: number; life: number; size: number; grow: number; a: number; va: number; ink: CanvasImageSource; alpha: number }

/** Étoile à quatre branches, ou bouffée ronde : dessinées une fois par couleur */
function sprite(kind: Finger['kind'], color: string) {
  const c = document.createElement('canvas'), n = c.width = c.height = 96, x = c.getContext('2d')!
  if (kind === 'smoke') {
    const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
    g.addColorStop(0, color); g.addColorStop(0.45, `color-mix(in srgb, ${color} 55%, transparent)`); g.addColorStop(1, 'transparent')
    x.fillStyle = g; x.fillRect(0, 0, n, n)
  } else {
    x.translate(n / 2, n / 2); x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 10; x.beginPath()
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 7 : 38; x.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
    x.fill()
  }
  return c
}

export function Fingertip({ finger, onEnd }: { finger: Finger; onEnd: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => {
    const { x: c, w, h } = screenCanvas(canvas.current!), { kind } = finger, inks = finger.colors.map((x) => sprite(kind, x)), stamp = emojiStamp()
    let grains: Grain[] = [], raf = 0, last: { x: number; y: number } | undefined, pressed: { x: number; y: number; t: number } | undefined, puff = 0
    const born = performance.now()
    let until = born + LIFE
    const some = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)]
    const add = (x: number, y: number, vx = 0, vy = 0) => {
      const now = performance.now(), smoke = kind === 'smoke'
      grains.push({
        x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, born: now, ink: some(inks), a: Math.random() * 6, va: (Math.random() - 0.5) * (smoke ? 0.8 : 4),
        ...(smoke ? { vx: vx * 0.12 + (Math.random() - 0.5) * 34, vy: -46 - Math.random() * 54, g: -8, life: 1900 + Math.random() * 1100, size: 34, grow: 150, alpha: 0.5 }
          : { vx: vx * 0.1 + (Math.random() - 0.5) * 90, vy: vy * 0.1 + (Math.random() - 0.5) * 90, g: kind === 'gold' ? 60 : 240, life: 600 + Math.random() * 700, size: 10 + Math.random() * 18, grow: -8, alpha: 1 }),
      })
      if (grains.length > 420) grains = grains.slice(-420)
    }
    const line = (x: number, y: number) => {
      const a = last ?? { x, y }, far = Math.hypot(x - a.x, y - a.y), n = Math.max(1, Math.ceil(far / (kind === 'smoke' ? 13 : 9)))
      for (let i = 1; i <= n; i++) add(a.x + ((x - a.x) * i) / n, a.y + ((y - a.y) * i) / n, (x - a.x) * 20, (y - a.y) * 20)
      last = { x, y }
      wake()
    }
    const conjure = (x: number, y: number) => {
      const size = 44, ink = stamp(some(HAT), size)
      for (let i = 0; i < 16; i++) add(x, y, (Math.random() - 0.5) * 2600, (Math.random() - 0.7) * 2600)
      grains.push({ x, y, vx: (Math.random() - 0.5) * 240, vy: -560, g: 1100, born: performance.now(), life: 1300, size: size * 1.3, grow: 0, a: 0, va: (Math.random() - 0.5) * 3, ink, alpha: 1 })
      wake()
    }
    let before = 0
    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - (before || now)) / 1000); before = now
      // Doigt posé sans bouger : le fumigène continue de fumer
      if (pressed && kind === 'smoke' && now - puff > 45) { puff = now; add(pressed.x, pressed.y); until = Math.max(until, Math.min(born + MOST, now + AFTER)) }
      grains = grains.filter((p) => now - p.born < p.life)
      c.clearRect(0, 0, w, h)
      for (const p of grains) {
        const k = (now - p.born) / p.life
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt
        const s = Math.max(1, p.size + p.grow * k)
        c.globalAlpha = p.alpha * (kind === 'smoke' ? Math.min(1, k * 8) * (1 - k) : k > 0.6 ? (1 - k) / 0.4 : 1)
        c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.drawImage(p.ink, -s / 2, -s / 2, s, s); c.restore()
      }
      raf = grains.length || pressed ? requestAnimationFrame(frame) : 0
    }
    const wake = () => { if (!raf) { before = 0; raf = requestAnimationFrame(frame) } }

    const seen = () => { until = Math.max(until, Math.min(born + MOST, performance.now() + AFTER)) }
    const start = (x: number, y: number) => { last = undefined; pressed = { x, y, t: performance.now() }; seen(); line(x, y) }
    const go = (x: number, y: number) => { if (!pressed) return; pressed.t = Math.abs(x - pressed.x) + Math.abs(y - pressed.y) > 10 ? 0 : pressed.t; pressed.x = x; pressed.y = y; seen(); line(x, y) }
    const stop = () => { if (pressed && kind === 'magic' && performance.now() - pressed.t < 300) conjure(pressed.x, pressed.y); pressed = last = undefined }
    // Le toucher d'abord : `pointermove` s'arrête dès que la page défile, pas `touchmove`
    const touchStart = (e: TouchEvent) => start(e.touches[0].clientX, e.touches[0].clientY), touchMove = (e: TouchEvent) => go(e.touches[0].clientX, e.touches[0].clientY)
    const mouseDown = (e: PointerEvent) => { if (e.pointerType === 'mouse') start(e.clientX, e.clientY) }, mouseMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') go(e.clientX, e.clientY) }, mouseUp = (e: PointerEvent) => { if (e.pointerType === 'mouse') stop() }
    const on = { passive: true, capture: true } as const
    addEventListener('touchstart', touchStart, on); addEventListener('touchmove', touchMove, on); addEventListener('touchend', stop, on); addEventListener('touchcancel', stop, on)
    addEventListener('pointerdown', mouseDown, on); addEventListener('pointermove', mouseMove, on); addEventListener('pointerup', mouseUp, on)

    // La première traînée, sans doigt : une boucle en travers de ce qu'on voit
    let show = 0
    if (!calm()) {
      const k = hiddenNow(), mid = k.top + (h - k.up - k.top) * 0.5, t0 = performance.now()
      const sweep = () => {
        const t = (performance.now() - t0) / 950
        if (t >= 1 || pressed) { last = pressed && last; return }
        line(w * (0.08 + t * 0.84), mid - Math.sin(t * Math.PI * 2) * Math.min(120, (h - k.up - k.top) * 0.26))
        show = requestAnimationFrame(sweep)
      }
      sweep()
    }
    const watch = setInterval(() => { if (performance.now() > until && !grains.length && !pressed) end.current(); else if (performance.now() > born + MOST) end.current() }, 300)
    return () => {
      cancelAnimationFrame(raf); cancelAnimationFrame(show); clearInterval(watch)
      removeEventListener('touchstart', touchStart, on); removeEventListener('touchmove', touchMove, on); removeEventListener('touchend', stop, on); removeEventListener('touchcancel', stop, on)
      removeEventListener('pointerdown', mouseDown, on); removeEventListener('pointermove', mouseMove, on); removeEventListener('pointerup', mouseUp, on)
    }
  }, [finger])
  return <canvas ref={canvas} className="toys" aria-hidden="true" />
}
