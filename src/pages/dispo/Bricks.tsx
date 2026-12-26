// « Lego » : la page devient un mur de briques à ses propres couleurs, s'écroule, et se remonte au toucher.
import { useEffect, useRef, useState } from 'react'
import { calm, screenCanvas, useTakeover } from './takeover'

const U = 20, H = 24 // un tenon de large, une brique de haut (les proportions des vraies)
interface Brick { x: number; y: number; w: number; row: number; color: string; /** Où elle finit, à terre ou hors de l'écran */ tx: number; ty: number; turn: number; wait: number }

const solid = (c: string) => c && c !== 'transparent' && !/^rgba\(.*, 0?\.?[0-4]?\d*\)$/.test(c)
/** Couleur visible à un endroit de la page : celle du texte si on tombe dessus, sinon le premier fond plein */
function colorAt(x: number, y: number, texts: { r: DOMRect; color: string }[], page: string) {
  const t = texts.find(({ r }) => x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 5 && y <= r.bottom + 5)
  if (t) return t.color
  for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) {
    const s = getComputedStyle(el)
    if (el instanceof SVGElement && solid(s.fill)) return s.fill
    if (solid(s.backgroundColor)) return s.backgroundColor
  }
  return page
}
function textRects() {
  const out: { r: DOMRect; color: string }[] = [], range = document.createRange()
  const walk = document.createTreeWalker(document.querySelector('.dispo')!, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement!
    if (!n.textContent!.trim()) continue
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) if (r.bottom > 0 && r.top < innerHeight && r.width > 2) out.push({ r, color: getComputedStyle(el).color })
  }
  return out
}

function build(w: number, h: number): Brick[] {
  const texts = textRects(), page = getComputedStyle(document.documentElement).backgroundColor
  const rows = Math.ceil(h / H), out: Brick[] = []
  for (let row = 0; row < rows; row++) {
    const y = h - (row + 1) * H
    for (let x = row % 2 ? -U : 0; x < w;) {
      const n = Math.random() < 0.55 ? 2 : Math.random() < 0.6 ? 4 : 3, bw = n * U
      out.push({ x, y, w: bw, row, color: colorAt(Math.min(w - 2, Math.max(2, x + bw / 2)), Math.max(1, y + H / 2), texts, page), tx: x + (Math.random() - 0.5) * 60, ty: h + 60, turn: (Math.random() - 0.5) * 2.4, wait: row * 13 + Math.random() * 140 })
      x += bw
    }
  }
  // Une partie reste en tas en bas de l'écran, le reste passe à travers le sol
  const pile = out.filter((b) => b.y < h - 7 * H).sort(() => Math.random() - 0.5) // une brique du tas tombe toujours de plus haut
  for (let r = 0, k = 0; r < 6; r++) {
    for (let x = r * 26 + Math.random() * 20; x < w - r * 26; x += 46) {
      const b = pile[k++]
      if (b) Object.assign(b, { tx: x - b.w / 2 + 20, ty: h - (r + 1) * H * 0.82 + Math.random() * 8, turn: (Math.random() - 0.5) * 0.7 })
    }
  }
  return out
}

function draw(x: CanvasRenderingContext2D, b: Brick, px: number, py: number, turn: number) {
  x.save()
  x.translate(px + b.w / 2, py + H / 2); x.rotate(turn); x.translate(-b.w / 2, -H / 2)
  x.fillStyle = b.color
  for (let i = 0; i < b.w / U; i++) x.fillRect(i * U + 4, -5, U - 8, 6)
  x.fillRect(0, 0, b.w, H)
  x.fillStyle = 'rgb(255 255 255 / .22)'; x.fillRect(0, 0, b.w, 2)
  for (let i = 0; i < b.w / U; i++) x.fillRect(i * U + 4, -5, U - 8, 1.5)
  x.fillStyle = 'rgb(0 0 0 / .2)'; x.fillRect(0, H - 2, b.w, 2); x.fillRect(b.w - 1.5, 0, 1.5, H)
  x.restore()
}

const HOLD = 520, G = 2600, BACK = 460
/** Instant (ms) où la brique touche le sol */
const lands = (b: Brick) => HOLD + b.wait + Math.sqrt((2 * (b.ty - b.y)) / G) * 1000

export function Bricks({ onClose }: { onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const wall = useRef<Brick[]>([])
  const box = useTakeover(() => { wall.current = build(innerWidth, innerHeight) })
  const [phase, setPhase] = useState<'fall' | 'down' | 'back' | 'up'>('fall')

  useEffect(() => {
    if (phase === 'up') { const t = setTimeout(onClose, calm() ? 0 : 240); return () => clearTimeout(t) }
    const { x, w, h } = screenCanvas(canvas.current!), bricks = wall.current, still = calm()
    const back = phase === 'back', rows = h / H
    const end = back ? rows * 15 + BACK + 60 : Math.max(...bricks.map(lands))
    let raf = 0, t0 = 0
    const frame = (now: number) => {
      t0 ||= now
      const t = still || phase === 'down' ? end : now - t0
      x.clearRect(0, 0, w, h)
      for (const b of bricks) {
        let k: number // 0 = dans le mur, 1 = à terre
        let y: number
        if (back) {
          k = 1 - Math.min(1, Math.max(0, (t - b.row * 15) / BACK)); k = k ** 3
          y = b.y + (b.ty - b.y) * k
        } else {
          const s = Math.max(0, t - HOLD - b.wait) / 1000, all = b.ty - b.y
          y = b.y + Math.min(all, (G * s * s) / 2); k = all > 0 ? Math.min(1, Math.sqrt((y - b.y) / all)) : 1
          if (y > h + 40) continue
        }
        draw(x, b, b.x + (b.tx - b.x) * k + (!back && t < HOLD ? Math.sin(t / 26 + b.row) * (t / HOLD) * 1.6 : 0), y, b.turn * k)
      }
      if (t < end) raf = requestAnimationFrame(frame)
      else if (phase !== 'down') setPhase(back ? 'up' : 'down')
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <dialog ref={box} tabIndex={-1} className={`bricks ${phase}`} aria-label="La page s’est écroulée" onClose={onClose} onPointerDown={() => phase === 'down' && setPhase('back')}>
      <canvas ref={canvas} aria-hidden="true" />
      {phase === 'down' && <div role="status"><b>La page n’a pas tenu.</b><button type="button" onClick={() => setPhase('back')}>La remonter</button></div>}
    </dialog>
  )
}
