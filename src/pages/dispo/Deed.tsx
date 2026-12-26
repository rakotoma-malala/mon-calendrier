// Plus de huit heures : c'est un CDI. Le contrat se signe au doigt ; la signature ne part nulle part, elle reste sur la feuille.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { nb } from '../../fun'
import { contract, SIGNED } from '../../games'
import { useTakeover } from './takeover'

export function Deed({ nick, name, when, onClose }: { nick: string; name: string; when?: string; onClose: () => void }) {
  const box = useTakeover()
  const canvas = useRef<HTMLCanvasElement>(null)
  const pen = useRef<{ x: number; y: number; w: number } | undefined>(undefined)
  const ink = useRef(0)
  const [state, setState] = useState<'blank' | 'signed' | 'hired'>('blank')
  const text = contract(nick, name)

  const clear = () => { const c = canvas.current!, k = Math.min(3, devicePixelRatio || 1); c.width = c.clientWidth * k; c.height = c.clientHeight * k; c.getContext('2d')!.scale(k, k); ink.current = 0; setState('blank') }
  useEffect(clear, [])
  const at = (e: PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const move = (e: PointerEvent) => {
    const a = pen.current
    if (!a || state === 'hired') return
    const b = at(e), d = Math.hypot(b.x - a.x, b.y - a.y), g = canvas.current!.getContext('2d')!
    if (d < 1.5) return
    const w = a.w * 0.6 + 0.4 * Math.max(1.4, 4.4 - d * 0.16) // une plume : fine quand on va vite
    g.strokeStyle = '#1c2f8f'; g.lineCap = 'round'; g.lineWidth = w
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
    ink.current += d; pen.current = { ...b, w }
    if (ink.current > SIGNED && state === 'blank') setState('signed')
  }
  return (
    <dialog ref={box} tabIndex={-1} className="deed" aria-label="Contrat à durée indéterminée" onClose={onClose}>
      <article>
        <h2>Contrat à durée indéterminée</h2>
        <p>{nb(text.who)}</p>
        {when && <p>{nb(`Prise de poste : ${when}.`)}</p>}
        <ol>{text.clauses.map((c) => <li key={c}>{nb(c)}</li>)}</ol>
        <div className="sign">
          <small>{state === 'blank' ? 'Signe ici, avec le doigt' : 'Lu et approuvé. Surtout approuvé.'}</small>
          <canvas ref={canvas} role="img" aria-label="Zone de signature" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pen.current = { ...at(e), w: 3 } }} onPointerMove={move} onPointerUp={() => { pen.current = undefined }} onPointerCancel={() => { pen.current = undefined }} />
          {state === 'hired' && <em aria-hidden="true">Embauché·e</em>}
        </div>
        <footer>
          {state === 'hired' ? <p role="status">Bienvenue dans l’équipe. La machine à café est en panne.</p> : (
            <><button type="button" className="link" disabled={state === 'blank'} onClick={clear}>Gommer</button><button type="button" className="go" disabled={state === 'blank'} onClick={() => setState('hired')}>Tamponner</button></>
          )}
        </footer>
      </article>
      <button type="button" className="link" onClick={onClose}>{state === 'hired' ? 'Aller travailler' : 'Refuser le poste'}</button>
    </dialog>
  )
}
