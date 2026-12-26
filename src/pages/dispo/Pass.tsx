// Le pass paddock de la page partagée, objet à manipuler : le cordon se tire (le pass se balance,
// trop fort il tombe), l'en-tête se gratte, le trait rouge se presse longtemps (jeu des feux).
// Tout ce qui est imprimé sur le pass (`under` : jours, créneaux, demande) pend au même cordon.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type TouchEvent } from 'react'
import { LINES, pick } from '../../fun'
import { calm } from './takeover'

const DEG = 0.05, MAX = 7 // degrés par pixel tiré, et au plus : le pass est long, son pied part loin
const BREAK = 150 // px : au-delà, le cordon lâche
const HOLD = 550 // ms d'appui sur le trait rouge

/** Carte dorée avec le mot caché : sert d'encre au doigt qui gratte */
function foil(w: number, h: number, dpr: number, text: string) {
  const c = document.createElement('canvas')
  c.width = w * dpr; c.height = h * dpr
  const x = c.getContext('2d')!
  x.scale(dpr, dpr)
  const g = x.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#ffe08a'); g.addColorStop(0.5, '#f2b93b'); g.addColorStop(1, '#ffd873')
  x.fillStyle = g; x.fillRect(0, 0, w, h)
  x.fillStyle = '#141722'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = "italic 800 26px 'Paddock Display', system-ui"
  const lines: string[] = ['']
  for (const word of text.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim()
    if (x.measureText(next).width > w - 64) lines.push(word)
    else lines[lines.length - 1] = next
  }
  lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + 20 + (i - (lines.length - 1) / 2) * 32))
  return c
}

export function Pass({ children, under, onTap, onGame, onPull, onScratch }: {
  children: ReactNode; under: ReactNode; /** En-tête touché, et où ; rend la force du coup */ onTap: (x: number, y: number) => number; onGame: () => void; onPull: (broken: boolean) => void; onScratch: () => void
}) {
  const rig = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [won, setWon] = useState<string>()
  const timers = useRef<{ hold?: number; fade?: number; won?: number }>({})

  // --- Cordon : pendule amorti, rattrapable en plein balancement ---
  const s = useRef({ a: 0, va: 0, y: 0, vy: 0, raf: 0 }).current
  const pull = useRef<{ x: number; y: number; a0: number; y0: number; lastX: number; lastT: number; far: number } | undefined>(undefined)
  const paint = () => { if (rig.current) rig.current.style.transform = s.a || s.y ? `translateY(${s.y}px) rotate(${s.a}deg)` : '' }
  const rest = () => { cancelAnimationFrame(s.raf); s.a = s.va = s.y = s.vy = 0; paint() }
  const swing = () => {
    if (calm()) return rest()
    let last = performance.now()
    const step = (t: number) => {
      const dt = Math.min(0.032, Math.max(0, (t - last) / 1000)); last = t
      s.va += (-34 * s.a - 2.4 * s.va) * dt; s.a += s.va * dt
      s.vy += (-260 * s.y - 24 * s.vy) * dt; s.y += s.vy * dt
      if (Math.abs(s.a) < 0.05 && Math.abs(s.va) < 0.4 && Math.abs(s.y) < 0.3 && Math.abs(s.vy) < 3) return rest()
      paint()
      s.raf = requestAnimationFrame(step)
    }
    s.raf = requestAnimationFrame(step)
  }
  /** Un coup sur l'en-tête : le pass encaisse, un peu plus à chaque fois */
  const jolt = (e: React.MouseEvent) => {
    const k = onTap(e.clientX, e.clientY)
    cancelAnimationFrame(s.raf)
    s.va += (e.clientX < innerWidth / 2 ? 1 : -1) * k * 1.7; s.vy += k * 44
    swing()
  }
  const fall = () => {
    const el = card.current!
    if (calm()) return void el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 })
    const down = el.animate([{ transform: 'none' }, { transform: 'translateY(110vh) rotate(38deg)' }], { duration: 750, easing: 'cubic-bezier(.5, 0, .9, .5)', fill: 'forwards' })
    down.onfinish = () => {
      down.cancel()
      el.animate([{ transform: 'translateY(-110vh)' }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.2, .9, .3, 1.15)' })
    }
  }
  const strap = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      cancelAnimationFrame(s.raf)
      e.currentTarget.setPointerCapture(e.pointerId)
      pull.current = { x: e.clientX, y: e.clientY, a0: s.a, y0: s.y, lastX: e.clientX, lastT: e.timeStamp, far: 0 }
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const g = pull.current
      if (!g) return
      const dx = e.clientX - g.x, dy = e.clientY - g.y
      g.far = Math.max(g.far, Math.hypot(dx, dy))
      if (g.far > BREAK) { pull.current = undefined; swing(); fall(); return onPull(true) }
      s.a = Math.max(-MAX, Math.min(MAX, g.a0 - dx * DEG))
      s.y = Math.max(-6, g.y0 + dy * 0.5) // retenu par le cordon
      s.va = (-(e.clientX - g.lastX) * DEG * 1000) / Math.max(8, e.timeStamp - g.lastT); s.vy = 0
      g.lastX = e.clientX; g.lastT = e.timeStamp
      if (!calm()) paint()
    },
    onPointerUp: () => { const g = pull.current; pull.current = undefined; if (g) { swing(); if (g.far > 25) onPull(false) } },
    onPointerCancel: () => { pull.current = undefined; swing() },
    // Tirer le cordon n'est pas « tirer la page »
    onTouchStart: (e: TouchEvent) => e.stopPropagation(),
    onTouchEnd: (e: TouchEvent) => e.stopPropagation(),
  }

  // --- Grattage : frottements horizontaux (le défilement vertical reste à la page) ---
  const rub = useRef<{ x: number; y: number; on: boolean } | undefined>(undefined)
  const ink = useRef<{ ctx: CanvasRenderingContext2D; text: string; dist: number; w: number } | undefined>(undefined)
  const wipe = () => { ink.current = undefined; const c = canvas.current; if (c) { c.width = 0; c.height = 0 } }
  const scratch = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { rub.current = { x: e.clientX, y: e.clientY, on: false } },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const g = rub.current
      if (!g || won) return
      const dx = e.clientX - g.x, dy = e.clientY - g.y
      if (!g.on) {
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return
        g.on = true
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      const c = canvas.current!, box = c.parentElement!.getBoundingClientRect()
      clearTimeout(timers.current.fade)
      c.style.opacity = '1'
      if (!ink.current) {
        const w = box.width, h = box.height, dpr = Math.min(2, devicePixelRatio || 1), text = pick(LINES.scratch)
        c.width = w * dpr; c.height = h * dpr
        const ctx = c.getContext('2d')!
        ctx.strokeStyle = ctx.createPattern(foil(w, h, dpr, text), 'no-repeat')!
        ctx.lineWidth = 46 * dpr; ctx.lineCap = ctx.lineJoin = 'round'
        ink.current = { ctx, text, dist: 0, w }
      }
      const i = ink.current, k = c.width / box.width
      i.ctx.beginPath(); i.ctx.moveTo((g.x - box.left) * k, (g.y - box.top) * k); i.ctx.lineTo((e.clientX - box.left) * k, (e.clientY - box.top) * k); i.ctx.stroke()
      i.dist += Math.hypot(dx, dy)
      g.x = e.clientX; g.y = e.clientY
      if (i.dist > i.w * 3.5) {
        setWon(i.text); rub.current = undefined
        setTimeout(wipe, 300)
        clearTimeout(timers.current.won)
        timers.current.won = window.setTimeout(() => setWon(undefined), 8000)
        onScratch()
      }
    },
    onPointerUp: () => end(),
    onPointerCancel: () => end(),
  }
  // Pas assez gratté : la trace dorée reste un instant (indice), puis s'efface
  const end = () => {
    if (rub.current?.on) timers.current.fade = window.setTimeout(() => { if (canvas.current) canvas.current.style.opacity = '0'; timers.current.fade = window.setTimeout(wipe, 350) }, 1400)
    rub.current = undefined
  }

  // --- Trait rouge : appui long ---
  const release = () => clearTimeout(timers.current.hold), laid = useRef({ x: 0, y: 0 })
  const kerb = {
    onPointerDown: (e: PointerEvent) => { e.stopPropagation(); release(); laid.current = { x: e.clientX, y: e.clientY }; timers.current.hold = window.setTimeout(onGame, HOLD) },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - laid.current.x, e.clientY - laid.current.y) > 16) release() }, // le doigt s'en va : il gratte, ou il tire la page
    onPointerUp: release, onPointerCancel: release, onPointerLeave: release,
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); if (e.detail === 0) onGame() }, // clavier et lecteur d'écran
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }

  useEffect(() => () => { cancelAnimationFrame(s.raf); Object.values(timers.current).forEach(clearTimeout) }, [s])

  return (
    <div className="rig" ref={rig}>
      <div className="strap" aria-hidden="true" {...strap} />
      <div className="grand" ref={card}>
        <section className="pass" onClick={jolt} {...scratch}>
          <button type="button" className="kerb" aria-label="Jouer au départ arrêté" {...kerb} />
          <div className="pass-in">{children}</div>
          <canvas className="ink" ref={canvas} aria-hidden="true" />
          {won && <p className="scratched" role="status" onClick={(e) => { e.stopPropagation(); setWon(undefined) }}>{won}</p>}
        </section>
        {under}
      </div>
    </div>
  )
}
