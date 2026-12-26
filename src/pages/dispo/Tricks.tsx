// Les tours que la page joue toute seule : l'eau du naufrage, la poussière du claquement, le chat de Rocket League.
// Posés par-dessus, ils ne prennent pas le doigt (sauf le bouton du chat) : on peut continuer à écrire dessous.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TRICKS } from '../../fun'
import { chatter } from '../../games'
import { calm, roomVars, screenCanvas, type Hidden } from './takeover'


const WAVE = `M0 14${Array.from({ length: 12 }, (_, i) => `q20 ${i % 2 ? 14 : -14} 40 0`).join('')}V400H0Z`
/** L'iceberg passe, la page penche et coule, l'eau monte (`.dispo.sink` pour la page) */
export function Sea({ hidden }: { hidden: Hidden }) {
  return (
    <div className="sea" aria-hidden="true" style={roomVars(hidden)}>
      <svg className="iceberg" viewBox="0 0 160 120"><path d="M8 78L34 40L52 50L78 8L104 34L118 28L152 78Z" /><path className="shade" d="M78 8L104 34L96 78H66L84 44Z" /><path className="shade" d="M118 28L152 78H124Z" /><path className="under" d="M8 78H152L128 112H40Z" /></svg>
      <svg className="wave back" viewBox="0 0 480 400" preserveAspectRatio="none"><path d={WAVE} /></svg>
      <svg className="wave" viewBox="0 0 480 400" preserveAspectRatio="none"><path d={WAVE} /></svg>
      <p>Il y avait de la place pour deux.</p>
    </div>
  )
}

/** Répondre plus de fois que ça coupe le chat tout de suite, comme dans le jeu */
const SPAM = 6
/** « What a save! », de plus en plus vite, jusqu'à la coupure du chat ; un bouton pour répondre pareil */
export function Chat({ nick, name, hidden }: { nick: string; name: string; hidden: Hidden }) {
  const [lines] = useState(() => chatter(nick, name))
  const [said, setSaid] = useState<typeof lines>([])
  const [n, setN] = useState(0)
  const mine = useRef(0)
  useEffect(() => { const all = lines.map((l, i) => setTimeout(() => { setN(i + 1); if (mine.current < SPAM) setSaid((s) => [...s, l]) }, l.at)); return () => all.forEach(clearTimeout) }, [lines])
  const muted = n === lines.length || mine.current >= SPAM
  const reply = () => { if (muted) return; mine.current++; setSaid((s) => [...s, { at: 0, me: true, who: name.trim() || 'Toi', text: 'What a save!' }]) }
  return (
    <div className="banter" style={roomVars(hidden)}>
      <ul aria-hidden="true">{said.map((l, i) => <li key={i} className={l.me ? 'me' : ''}><b>{l.who}</b> {l.text}</li>)}</ul>
      {muted ? <p>Chat désactivé pendant 3 secondes.</p> : <button type="button" onPointerDown={(e) => { e.preventDefault(); reply() }} onClick={(e) => { if (e.detail === 0) reply() }}>What a save!</button>}
    </div>
  )
}

interface Grain { x: number; y: number; at: number; life: number; dx: number; dy: number; size: number; color: string }
/** La moitié de ce qui est à l'écran part en poussière, puis revient comme si de rien n'était */
export function Dust() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const seen = (el: Element) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0 }
    // Jamais ce que la personne est en train de remplir
    const all = [...document.querySelectorAll('.dispo .strap, .dispo .pass, .dispo .dispo-strip button, .dispo .dispo-pills button, .dispo .act, .dispo .times, .dispo .ticket, .dispo .go, .dispo .dispo-dayname, .dispo .dispo-info, .dispo-form h2, .dispo .ask')].filter((el) => seen(el) && !el.contains(document.activeElement))
    const half = all.map((el) => ({ el, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, Math.ceil(all.length / 2)).map((x) => x.el)
    const still = calm(), grains: Grain[] = [], page = getComputedStyle(document.documentElement).backgroundColor
    half.forEach((el, k) => {
      const wait = 200 + (k / half.length) * 900, r = el.getBoundingClientRect(), s = getComputedStyle(el)
      el.animate(still ? [{ opacity: 1 }, { opacity: 0, offset: 0.2 }, { opacity: 0, offset: 0.75 }, { opacity: 1 }] : [
        { opacity: 1, filter: 'blur(0)', translate: '0 0' }, { opacity: 0, filter: 'blur(5px)', translate: '14px -8px', offset: 0.2 }, { opacity: 0, translate: '0 0', filter: 'blur(3px)', offset: 0.75 }, { opacity: 1, filter: 'blur(0)', translate: '0 0' },
      ], { duration: TRICKS.dust - 300 - wait, delay: wait, easing: 'ease-in-out' })
      if (still) return
      const back = s.backgroundColor === 'rgba(0, 0, 0, 0)' || s.backgroundColor === page ? s.color : s.backgroundColor
      const n = Math.min(170, 24 + (r.width * r.height) / 110)
      for (let i = 0; i < n; i++) {
        const x = Math.random()
        grains.push({ x: r.left + x * r.width, y: r.top + Math.random() * r.height, at: wait + x * 420 + Math.random() * 160, life: 700 + Math.random() * 1100, dx: 50 + Math.random() * 130, dy: -30 - Math.random() * 90, size: 1.2 + Math.random() * 2.6, color: Math.random() < 0.3 ? s.color : back })
      }
    })
    if (!grains.length) return
    const { x: c, w, h } = screenCanvas(canvas.current!), end = Math.max(...grains.map((g) => g.at + g.life))
    let raf = 0, t0 = 0
    const frame = (now: number) => {
      t0 ||= now
      const t = now - t0
      c.clearRect(0, 0, w, h)
      for (const g of grains) {
        const k = (t - g.at) / g.life
        if (k <= 0 || k >= 1) continue
        c.globalAlpha = (1 - k) * 0.9; c.fillStyle = g.color
        c.fillRect(g.x + g.dx * k * k + Math.sin(k * 7 + g.y) * 6 * k, g.y + g.dy * k, g.size * (1 - k * 0.5), g.size * (1 - k * 0.5))
      }
      if (t < end) raf = requestAnimationFrame(frame)
      else c.clearRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={canvas} className="grains" aria-hidden="true" />
}
