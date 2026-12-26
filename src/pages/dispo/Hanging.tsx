// Ce qui pend au plafond au bout d'un fil, et qu'on tire : l'ampoule (thème changé) et l'araignée (vendredi 13).
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { calm, hiddenNow } from './takeover'

const STAY = 9000, CLICK = 34, SNAP = 200 // ms sans y toucher, px tirés pour l'interrupteur, px pour casser le fil

export function Hanging({ what, onEnd }: { what: 'bulb' | 'spider'; onEnd: () => void }) {
  const bob = useRef<HTMLButtonElement>(null), wire = useRef<SVGLineElement>(null), glow = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(true)
  const [burnt, setBurnt] = useState(false)
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  const bulb = what === 'bulb'
  const s = useRef({ x: 0, y: -110, vx: 0, vy: 0, len: 0, raf: 0, cut: false, pulls: 0, touched: 0, out: false }).current
  const hand = useRef<{ dx: number; dy: number; x: number; y: number; t: number; far: number } | undefined>(undefined)
  /** Où le fil est accroché, en travers de l'écran */
  const [anchor] = useState(() => Math.round(innerWidth * (bulb ? 0.78 : 0.26)))
  const [deep] = useState(() => hiddenNow().top + (bulb ? 158 : 236))

  const paint = () => {
    const x = anchor + s.x
    if (bob.current) bob.current.style.transform = `translate(${x}px, ${s.y}px) rotate(${-s.x * 0.12}deg)`
    const l = wire.current
    if (l) { l.setAttribute('x2', `${x}`); l.setAttribute('y2', `${s.cut ? -50 : s.y}`) }
    glow.current?.style.setProperty('--x', `${x}px`); glow.current?.style.setProperty('--y', `${s.y + 30}px`)
  }
  const wake = () => {
    if (s.raf) return
    if (calm() && !s.cut) { if (!hand.current) { s.x = 0; s.y = s.len } paint(); return }
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0, (now - last) / 1000)); last = now
      if (!hand.current) {
        if (s.cut) s.vy += 2300 * dt
        else { s.vx += (-46 * s.x - 1.7 * s.vx) * dt; s.vy += (-190 * (s.y - s.len) - 9 * s.vy) * dt }
        s.x += s.vx * dt; s.y += s.vy * dt
      }
      paint()
      if (s.cut && s.y > innerHeight + 80) return end.current()
      if (!hand.current && !s.cut && Math.abs(s.x) < 0.3 && Math.abs(s.vx) < 2 && Math.abs(s.y - s.len) < 0.3 && Math.abs(s.vy) < 2) { s.raf = 0; return }
      s.raf = requestAnimationFrame(tick)
    }
    s.raf = requestAnimationFrame(tick)
  }
  const leave = () => { if (s.out) return; s.out = true; setOn(true); s.len = -120; wake(); setTimeout(() => end.current(), 700) }

  useEffect(() => {
    s.len = deep; s.touched = performance.now(); wake()
    const t = setInterval(() => { if (!hand.current && performance.now() - s.touched > STAY) leave() }, 400)
    return () => { clearInterval(t); cancelAnimationFrame(s.raf); s.raf = 0 }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Un coup sur l'interrupteur ; au quatrième, l'ampoule grille */
  const flip = () => {
    if (++s.pulls < 4) return setOn((v) => !v)
    setOn(false); setBurnt(true); s.out = true
    setTimeout(() => end.current(), 1900)
  }
  /** L'araignée remonte, réfléchit, redescend ; à la troisième fois, elle s'en va pour de bon */
  const scare = () => {
    if (++s.pulls >= 3) return leave()
    s.len = 70; wake()
    setTimeout(() => { if (!s.out && !s.cut) { s.len = deep + s.pulls * 60; wake() } }, 1100)
  }
  const grip = {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      if (s.out || s.cut) return
      e.currentTarget.setPointerCapture(e.pointerId)
      s.touched = performance.now()
      hand.current = { dx: e.clientX - s.x, dy: e.clientY - s.y, x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }
      wake()
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const h = hand.current
      if (!h) return
      const now = performance.now(), dt = Math.max(8, now - h.t) / 1000
      h.far = Math.max(h.far, Math.hypot(e.clientX - h.dx - s.x, e.clientY - h.dy - s.y), Math.abs(s.y - s.len))
      s.vx = (e.clientX - h.x) / dt; s.vy = (e.clientY - h.y) / dt
      s.x = e.clientX - h.dx; s.y = Math.max(20, e.clientY - h.dy)
      h.x = e.clientX; h.y = e.clientY; h.t = now; s.touched = now
      if (calm()) paint()
      if (!bulb && Math.hypot(s.x, s.y - s.len) > SNAP) { hand.current = undefined; s.cut = true; s.out = true; wake() }
    },
    onPointerUp: () => {
      const h = hand.current
      hand.current = undefined
      if (!h) return
      if (bulb ? s.y - s.len > CLICK || h.far < 6 : h.far < 6) (bulb ? flip : scare)()
      wake()
    },
    onPointerCancel: () => { hand.current = undefined; wake() },
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); if (e.detail === 0) (bulb ? flip : scare)() }, // clavier et lecteur d'écran
  }
  return (
    <div className={`hanging ${what}`}>
      {bulb && <div ref={glow} className={`blackout${on ? '' : ' off'}${burnt ? ' burnt' : ''}`} />}
      <svg aria-hidden="true"><line ref={wire} x1={anchor} y1="0" x2={anchor} y2="0" /></svg>
      <button type="button" ref={bob} aria-label={bulb ? 'Tirer sur l’ampoule' : 'Déranger l’araignée'} {...grip}>
        {bulb ? (
          <svg className={`ampoule${on ? ' on' : ''}`} viewBox="0 0 60 118" aria-hidden="true">
            <path className="cap" d="M21 0h18v5h4v17H17V5h4z" />
            <path className="globe" d="M17 22h26c0 8 12 13 12 30a25 25 0 0 1-50 0c0-17 12-22 12-30z" />
            <path className="wire" d="M22 24l3 22 5-7 5 7 3-22" />
            <path className="chain" d="M30 78v26" /><circle className="pull" cx="30" cy="109" r="7" />
          </svg>
        ) : <span aria-hidden="true">🕷️</span>}
      </button>
    </div>
  )
}
