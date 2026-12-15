import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// ---------------------------------------------------------------------------
// Panneau du bas façon iOS : monte depuis le bas, suit le doigt 1:1 quand on le tire
// par la poignée, se ferme si le geste « projeté » l'emmène assez bas, sinon revient.
// Peut être rattrapé en pleine animation (on repart toujours de la position affichée).
// ---------------------------------------------------------------------------

/** Point d'arrivée d'un lancer (fonction de projection d'Apple, décélération type défilement) */
const project = (v: number, d = 0.998) => ((v / 1000) * d) / (1 - d)
/** Au-delà de la limite, le panneau suit de moins en moins (élastique d'iOS) */
const rubber = (over: number, dim = 300, c = 0.55) => (over * dim * c) / (dim + c * over)
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const OUT = 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)'

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const drag = useRef<{ y0: number; start: number; hist: { y: number; t: number }[] } | null>(null)

  const live = () => new DOMMatrixReadOnly(getComputedStyle(panel.current!).transform).m42 // position affichée
  const set = (y: number, transition = 'none') => {
    const el = panel.current!
    el.style.transition = transition
    el.style.transform = `translateY(${y}px)`
  }
  const close = () => {
    if (closing) return
    setClosing(true)
    if (reduced()) return onClose()
    set(panel.current!.offsetHeight, OUT)
    setTimeout(onClose, 260)
  }

  // Entrée : depuis le bas
  useEffect(() => {
    const el = panel.current!
    if (reduced()) return
    set(el.offsetHeight)
    requestAnimationFrame(() => requestAnimationFrame(() => set(0, OUT)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const down = (e: React.PointerEvent) => {
    if (closing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const y = live()
    set(y) // rattrapé en vol : on part d'où il est
    drag.current = { y0: e.clientY, start: y, hist: [{ y: e.clientY, t: e.timeStamp }] }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dy = e.clientY - d.y0
    // Vers le haut : résistance (élastique) plutôt qu'un arrêt sec
    set(dy >= 0 ? d.start + dy : d.start - rubber(-dy))
    d.hist = [...d.hist.slice(-4), { y: e.clientY, t: e.timeStamp }]
  }
  const up = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const a = d.hist[0], b = d.hist[d.hist.length - 1]
    const v = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0 // px/s
    const y = d.start + Math.max(0, e.clientY - d.y0)
    if (y + project(v, 0.99) > panel.current!.offsetHeight * 0.5) close() // 0,99 : décélération plus courte, adaptée à un panneau
    else set(0, OUT)
  }

  return createPortal(
    <div className={`sheet-bg${closing ? ' closing' : ''}`} onClick={close}>
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true"><i /></div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
