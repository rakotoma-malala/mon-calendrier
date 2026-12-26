// « Kebab », « tacos », « sushi » : c'est servi. Chaque doigt posé dessus est une bouchée, jusqu'à la dernière miette.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { biteLine } from '../../games'
import { calm, useTakeover } from './takeover'

const SIZE = 300, GRID = 20 // côté du dessin (points), cases pour savoir ce qu'il reste
interface Crumb { x: number; y: number; vx: number; vy: number; born: number; size: number; color: string }

export function Feast({ food, onClose }: { food: string; onClose: () => void }) {
  const box = useTakeover()
  const plate = useRef<HTMLCanvasElement>(null), floor = useRef<HTMLCanvasElement>(null)
  const s = useRef({ cells: new Set<number>(), full: 1, crumbs: [] as Crumb[], raf: 0 }).current
  const [left, setLeft] = useState(1)
  const [bites, setBites] = useState(0)
  const done = left < 0.05

  const serve = () => {
    const c = plate.current!, k = Math.min(3, devicePixelRatio || 1)
    c.width = c.height = SIZE * k
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.scale(k, k); x.font = `${SIZE * 0.82}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(food, SIZE / 2, SIZE * 0.54)
    // Les cases où il y a vraiment à manger
    s.cells = new Set()
    const px = x.getImageData(0, 0, c.width, c.height).data, step = c.width / GRID
    for (let i = 0; i < GRID * GRID; i++) { const at = (Math.floor(((i / GRID) | 0) * step + step / 2) * c.width + Math.floor((i % GRID) * step + step / 2)) * 4 + 3; if (px[at] > 120) s.cells.add(i) }
    s.full = Math.max(1, s.cells.size)
    setLeft(1); setBites(0)
  }
  useEffect(() => { serve(); return () => cancelAnimationFrame(s.raf) }, [food]) // eslint-disable-line react-hooks/exhaustive-deps

  const crumble = (x: number, y: number) => {
    if (calm()) return
    const c = floor.current!, w = (c.width = c.clientWidth), h = (c.height = c.clientHeight), g = c.getContext('2d')!, r = c.getBoundingClientRect(), now = performance.now()
    for (let i = 0; i < 16; i++) s.crumbs.push({ x: x - r.left, y: y - r.top, vx: (Math.random() - 0.5) * 420, vy: -120 - Math.random() * 340, born: now, size: 2 + Math.random() * 6, color: ['#e2b06a', '#c98a45', '#7fae4c', '#d4553d', '#f5e7c8'][i % 5] })
    cancelAnimationFrame(s.raf)
    let last = now
    const tick = (t: number) => {
      const dt = Math.min(0.04, (t - last) / 1000); last = t
      s.crumbs = s.crumbs.filter((b) => t - b.born < 1500 && b.y < h + 10)
      g.clearRect(0, 0, w, h)
      for (const b of s.crumbs) { b.vy += 1700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, b.size / 2, 0, 7); g.fill() }
      if (s.crumbs.length) s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
  }
  const bite = (e: PointerEvent) => {
    if ((e.target as Element).closest('button') || done) return
    const c = plate.current!, r = c.getBoundingClientRect(), k = SIZE / r.width
    let x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k
    if (x < -40 || y < -40 || x > SIZE + 40 || y > SIZE + 40) return
    // Un doigt posé à côté mord quand même dans le morceau le plus proche
    const near = [...s.cells].map((i) => ({ x: ((i % GRID) + 0.5) * (SIZE / GRID), y: (((i / GRID) | 0) + 0.5) * (SIZE / GRID) })).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
    if (near && Math.hypot(near.x - x, near.y - y) > 18) { x = near.x; y = near.y }
    const g = c.getContext('2d')!, size = 70, tilt = Math.random() * 6
    g.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 9; i++) { const a = tilt + (i / 9) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * size * 0.66, y + Math.sin(a) * size * 0.66, size * 0.36, 0, 7); g.fill() } // la marque des dents
    g.beginPath(); g.arc(x, y, size * 0.8, 0, 7); g.fill()
    g.globalCompositeOperation = 'source-over'
    for (const i of [...s.cells]) if (Math.hypot(((i % GRID) + 0.5) * (SIZE / GRID) - x, (((i / GRID) | 0) + 0.5) * (SIZE / GRID) - y) < size * 0.92) s.cells.delete(i)
    crumble(e.clientX, e.clientY)
    c.animate(calm() ? [] : [{ transform: 'scale(1)' }, { transform: `scale(.94) rotate(${Math.random() < 0.5 ? -3 : 3}deg)` }, { transform: 'scale(1)' }], { duration: 170 })
    const rest = s.cells.size / s.full
    setBites(bites + 1); setLeft(rest)
    if (rest < 0.05) g.clearRect(0, 0, SIZE, SIZE)
  }
  return (
    <dialog ref={box} tabIndex={-1} className="game plays feast" aria-label="À table" onClose={onClose} onPointerDown={bite}>
      <p className="game-top">À table</p>
      <div className="dish"><canvas ref={plate} role="img" aria-label="Le plat" />{done && <span aria-hidden="true">🧾</span>}</div>
      <canvas className="crumbs" ref={floor} aria-hidden="true" />
      <div className="game-msg"><b>{done ? `${bites} bouchées` : ''}</b><p role="status">{done ? 'Il reste l’addition. Elle est pour toi.' : biteLine(left)}</p></div>
      <div className="game-acts">
        {done && <button type="button" className="primary" onClick={serve}>La même chose</button>}
        <button type="button" className="link" onClick={onClose}>{done ? 'S’essuyer les doigts' : 'J’ai plus faim'}</button>
      </div>
    </dialog>
  )
}
