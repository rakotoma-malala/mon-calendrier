// « GTA » : cinq étoiles de recherche. Sans toucher l'écran, elles s'éteignent une à une ; au moindre doigt, elles reviennent.
import { useEffect, useRef, useState } from 'react'
import { caught, starsLeft } from '../../games'
import type { Hidden } from './takeover'
import { roomVars } from './takeover'

export function Wanted({ hidden, onEnd }: { hidden: Hidden; onEnd: () => void }) {
  const [stars, setStars] = useState(5)
  const [seen, setSeen] = useState(0)
  const [fate, setFate] = useState<'semé' | 'wasted'>()
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => {
    const born = performance.now()
    let last = born, touches = 0
    const spot = (e: Event) => { last = performance.now(); setStars(5); setSeen((n) => n + 1); if (e.type === 'pointerdown') touches++ }
    const on = { passive: true, capture: true } as const
    addEventListener('pointerdown', spot, on); addEventListener('keydown', spot, on); addEventListener('input', spot, on)
    const clock = setInterval(() => {
      const now = performance.now(), n = starsLeft(now - last)
      setStars(n)
      if (n && !caught(touches, now - born)) return
      setFate(n ? 'wasted' : 'semé'); off()
      setTimeout(() => end.current(), n ? 2800 : 1500)
    }, 90)
    const off = () => { clearInterval(clock); removeEventListener('pointerdown', spot, on); removeEventListener('keydown', spot, on); removeEventListener('input', spot, on) }
    return off
  }, [])
  return (
    <div className={`wanted${fate === 'wasted' ? ' wasted' : ''}`} style={roomVars(hidden)}>
      {!fate && <i className="cop" /> }{!fate && <i className="cop red" />}
      {fate !== 'wasted' && (
        <p role="status">
          <span key={seen} className={stars < 5 ? 'fading' : ''} aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <b key={i} className={i < stars ? 'on' : ''}>★</b>)}</span>
          <small>{fate ? 'Semé. Marche normalement.' : 'Ne touche plus à rien.'}</small>
        </p>
      )}
      {fate === 'wasted' && <strong role="status">Wasted</strong>}
    </div>
  )
}
