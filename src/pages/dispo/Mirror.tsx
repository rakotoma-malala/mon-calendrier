// « Tu te prends pour qui ? » : la page passe de l'autre côté du miroir. Trois coups de doigt, et il se brise.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { calm, roomVars, type Hidden } from './takeover'

const HITS = 3
interface Hit { x: number; y: number; d: string }

/** Une étoile de fêlures autour du coup : des rayons cassés, et deux anneaux */
function crack(x: number, y: number, reach: number): string {
  const n = 9 + Math.floor(Math.random() * 4), rays = Array.from({ length: n }, (_, i) => {
    let a = ((i + Math.random() * 0.7) / n) * Math.PI * 2, r = 0
    const pts: [number, number][] = [[x, y]], long = reach * (0.45 + Math.random() * 0.75)
    while (r < long) { r += 18 + Math.random() * long * 0.3; a += (Math.random() - 0.5) * 0.3; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]) }
    return pts
  })
  const line = (p: [number, number][]) => `M${p.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}`
  return [...rays.map(line), ...[1, 2].map((k) => `${line(rays.map((r) => r[Math.min(k, r.length - 1)]))}Z`)].join('')
}

export function Mirror({ hidden, onBreak, onEnd }: { hidden: Hidden; /** Le verre part en éclats : la page se remet à l'endroit */ onBreak: () => void; onEnd: () => void }) {
  const pane = useRef<HTMLDivElement>(null)
  const [hits, setHits] = useState<Hit[]>([])
  const [broken, setBroken] = useState(false)
  const last = hits.at(-1)

  const smash = (x: number, y: number) => {
    setBroken(true); onBreak()
    const r = pane.current!.getBoundingClientRect(), still = calm(), far = Math.hypot(r.width, r.height), n = 11
    // Des éclats en étoile autour du dernier coup, sur deux couronnes
    const edge = Array.from({ length: n }, (_, i) => ((i + Math.random() * 0.6) / n) * Math.PI * 2), at = (a: number, d: number) => `${(x + Math.cos(a) * d).toFixed(0)}px ${(y + Math.sin(a) * d).toFixed(0)}px`
    for (let i = 0; i < n; i++) for (const [from, to] of [[0, far * 0.22], [far * 0.22, far]]) {
      const a = edge[i], b = edge[(i + 1) % n] + (i === n - 1 ? Math.PI * 2 : 0), m = (a + b) / 2, s = document.createElement('i')
      s.style.clipPath = `polygon(${at(a, from)}, ${at(a, to)}, ${at(m, to * 1.05)}, ${at(b, to)}, ${at(b, from)})`
      s.style.transformOrigin = at(m, (from + Math.min(to, far * 0.5)) / 2)
      pane.current!.append(s)
      s.animate(still ? [{ opacity: 1 }, { opacity: 0 }] : [
        { transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(m) * 40}px, ${Math.sin(m) * 30 - 20}px) rotate(${(Math.random() - 0.5) * 20}deg)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${Math.cos(m) * 120}px, ${r.height * (0.7 + Math.random() * 0.6)}px) rotate(${(Math.random() - 0.5) * 220}deg)`, opacity: 0.7 },
      ], { duration: still ? 300 : 760 + Math.random() * 300, delay: from ? 60 : 0, easing: 'cubic-bezier(.4, 0, .9, .6)', fill: 'both' })
    }
    setTimeout(onEnd, still ? 320 : 1150)
  }
  const hit = (e: PointerEvent) => {
    e.stopPropagation()
    if (broken) return
    const r = pane.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    if (hits.length + 1 >= HITS) return smash(x, y)
    setHits([...hits, { x, y, d: crack(x, y, 90 + hits.length * 150) }])
  }
  // Personne ne le casse : il finit par céder tout seul
  useEffect(() => { const t = setTimeout(() => { if (!broken) smash(last?.x ?? innerWidth / 2, last?.y ?? innerHeight / 3) }, 7000); return () => clearTimeout(t) }, [broken]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`pane${broken ? ' broken' : ''}`} ref={pane} style={roomVars(hidden)} onPointerDown={hit} aria-hidden="true">
      {!broken && <svg key={hits.length} className={last ? 'knock' : ''}>{hits.map((h, i) => <g key={i}><path className="dark" d={h.d} /><path d={h.d} /></g>)}</svg>}
      {!broken && !hits.length && <p>Casse le miroir.</p>}
    </div>
  )
}
