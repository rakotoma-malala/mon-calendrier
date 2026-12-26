// L'heure miroir : ce qu'on dessine d'un côté se dessine de tous les autres.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { screenCanvas, useTakeover } from './takeover'

const SIDES = 8

export function Kaleido({ time, onClose }: { time: string; onClose: () => void }) {
  const box = useTakeover()
  const canvas = useRef<HTMLCanvasElement>(null)
  const page = useRef<ReturnType<typeof screenCanvas> | undefined>(undefined)
  const last = useRef<{ x: number; y: number; w: number } | undefined>(undefined)
  const hue = useRef(Math.random() * 360)
  const [drawn, setDrawn] = useState(false)
  const [h, m] = time.split(':')
  useEffect(() => { page.current = screenCanvas(canvas.current!) }, [])
  const draw = (e: PointerEvent) => {
    const a = last.current, p = page.current
    if (!a || !p) return
    const b = { x: e.clientX, y: e.clientY }, d = Math.hypot(b.x - a.x, b.y - a.y), cx = p.w / 2, cy = p.h * 0.44
    if (d < 2) return
    const w = a.w * 0.7 + 0.3 * Math.max(1.5, 9 - d * 0.22)
    hue.current += d * 0.35
    p.x.lineCap = 'round'; p.x.lineWidth = w; p.x.strokeStyle = `hsl(${hue.current % 360} 95% 68%)`; p.x.shadowColor = p.x.strokeStyle; p.x.shadowBlur = 9
    for (let i = 0; i < SIDES; i++) for (const flip of [1, -1]) {
      p.x.save(); p.x.translate(cx, cy); p.x.rotate((i / SIDES) * Math.PI * 2); p.x.scale(flip, 1)
      p.x.beginPath(); p.x.moveTo(a.x - cx, a.y - cy); p.x.lineTo(b.x - cx, b.y - cy); p.x.stroke(); p.x.restore()
    }
    last.current = { ...b, w }
    if (!drawn) setDrawn(true)
  }
  return (
    <dialog ref={box} tabIndex={-1} className={`kaleido${drawn ? ' drawn' : ''}`} aria-label="Le dessin miroir" onClose={onClose}
      onPointerDown={(e) => { if (!(e.target as Element).closest('button')) last.current = { x: e.clientX, y: e.clientY, w: 5 } }} onPointerMove={draw} onPointerUp={() => { last.current = undefined }} onPointerCancel={() => { last.current = undefined }}>
      <canvas ref={canvas} aria-hidden="true" />
      <p className="twin" aria-hidden="true">{h}<i>:</i>{m}</p>
      <p className="hint" role="status">{drawn ? '' : 'Dessine. L’autre côté te copie.'}</p>
      <div className="kaleido-acts">
        {drawn && <button type="button" onClick={() => { const p = page.current!; p.x.clearRect(0, 0, p.w, p.h); setDrawn(false) }}>Effacer</button>}
        <button type="button" onClick={onClose}>Revenir de ce côté</button>
      </div>
    </dialog>
  )
}
