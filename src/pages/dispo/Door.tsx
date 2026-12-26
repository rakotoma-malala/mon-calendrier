// « 1 h 40 » : la porte de la chambre 140. On glisse la clé dans la serrure, on tourne, et le concert est derrière.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Stage } from './Stage'
import { useTakeover } from './takeover'

const NEAR = 46, TURN = 80 // px autour de la serrure, degrés pour ouvrir

export function Door({ onClose }: { onClose: () => void }) {
  const box = useTakeover()
  const key = useRef<HTMLButtonElement>(null), lock = useRef<HTMLElement>(null)
  const [step, setStep] = useState<'key' | 'turn' | 'open'>('key')
  const at = useRef({ x: 0, y: 0, a: 0 }).current
  const hand = useRef<{ x: number; y: number; from: number } | undefined>(undefined)
  const paint = () => { if (key.current) key.current.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${at.a}deg)` }
  const middle = () => { const r = lock.current!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
  const open = () => { hand.current = undefined; at.a = 90; paint(); setStep('open') }
  /** La clé trouve la serrure : elle s'y aligne toute seule */
  const seat = () => { const r = key.current!.getBoundingClientRect(), m = middle(); at.x += m.x - (r.left + r.width / 2); at.y += m.y - (r.top + r.height / 2); paint(); hand.current = undefined; setStep('turn') }

  const down = (e: PointerEvent) => {
    if (step === 'open') return
    box.current?.setPointerCapture(e.pointerId)
    const m = middle()
    hand.current = { x: e.clientX - at.x, y: e.clientY - at.y, from: (Math.atan2(e.clientY - m.y, e.clientX - m.x) * 180) / Math.PI - at.a }
  }
  const move = (e: PointerEvent) => {
    const h = hand.current
    if (!h) return
    if (step === 'key') {
      at.x = e.clientX - h.x; at.y = e.clientY - h.y; paint()
      const r = key.current!.getBoundingClientRect(), m = middle()
      if (Math.hypot(r.left + r.width / 2 - m.x, r.top + r.height / 2 - m.y) < NEAR) seat()
    } else if (step === 'turn') {
      const m = middle(), a = (Math.atan2(e.clientY - m.y, e.clientX - m.x) * 180) / Math.PI - h.from
      at.a = Math.max(0, Math.min(90, Math.abs(((a + 540) % 360) - 180))); paint() // dans un sens ou dans l'autre
      if (at.a > TURN) open()
    }
  }
  const up = () => { if (!hand.current) return; hand.current = undefined; if (step === 'turn') { at.a = 0; paint() } }
  useEffect(() => { if (step === 'open' && key.current) key.current.blur() }, [step])
  return (
    <dialog ref={box} tabIndex={-1} className={`room140 ${step}`} aria-label="La chambre 140" onClose={onClose} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="doorway">
        <div className="behind" aria-hidden="true">{step === 'open' && <Stage chant="140" />}</div>
        <div className="leaf">
          <b aria-hidden="true">140</b><i className="spy" aria-hidden="true" />
          <i className="lock" ref={lock} aria-hidden="true" /><i className="knob" aria-hidden="true" />
        </div>
      </div>
      <button type="button" className="key" ref={key} aria-label={step === 'turn' ? 'Tourner la clé' : 'Mettre la clé dans la serrure'} onPointerDown={down} onClick={(e) => { if (e.detail === 0) (step === 'key' ? seat : open)() }}><span aria-hidden="true">🗝️</span></button>
      <p role="status">{step === 'key' ? 'Voilà ta clé.' : step === 'turn' ? 'Tourne.' : 'Le concert était dans ta chambre depuis le début.'}</p>
      <button type="button" className="link" onClick={onClose}>{step === 'open' ? 'Refermer doucement' : 'Rendre la clé'}</button>
    </dialog>
  )
}
