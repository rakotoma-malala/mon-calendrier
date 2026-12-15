import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { dragPosition, shouldClose, type Sample } from './sheetGesture'

// ---------------------------------------------------------------------------
// Panneau du bas façon iOS : monte depuis le bas, suit le doigt 1:1 quand on le tire
// par la poignée, se ferme si le geste « projeté » l'emmène assez bas, sinon revient.
// Peut être rattrapé en pleine animation (on repart toujours de la position affichée).
// ---------------------------------------------------------------------------

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const OUT = 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)'

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const drag = useRef<{ y0: number; start: number; hist: Sample[] } | null>(null)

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
    set(dragPosition(d.start, dy))
    d.hist = [...d.hist.slice(-4), { y: e.clientY, t: e.timeStamp }]
  }
  const up = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (shouldClose(d.start + (e.clientY - d.y0), d.hist, panel.current!.offsetHeight)) close()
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
