// « Film » : le générique de fin de la demande. Il défile seul, et plus vite tant qu'on appuie.
import { useEffect, useRef, useState } from 'react'
import { nb } from '../../fun'
import { credits } from '../../games'
import { calm, useTakeover } from './takeover'

const SPEED = 82 // px par seconde

export function Credits({ onClose, ...of }: { nick: string; name: string; motif: string; when?: string; onClose: () => void }) {
  const box = useTakeover()
  const roll = useRef<HTMLDivElement>(null)
  const film = useRef<Animation | undefined>(undefined)
  const [c] = useState(() => credits(of))
  const [still] = useState(calm) // mouvement réduit : tout le texte d'un coup, on le fait défiler soi-même
  const [over, setOver] = useState(false)
  useEffect(() => {
    if (still) return
    const el = roll.current!, from = innerHeight * 0.4, to = -el.offsetHeight - 20
    const a = film.current = el.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: ((from - to) / SPEED) * 1000, delay: 900, fill: 'both' })
    a.onfinish = () => setOver(true)
    return () => a.cancel()
  }, [still])
  const rate = (r: number) => { if (film.current?.playState === 'running') film.current.playbackRate = r }
  return (
    <dialog ref={box} tabIndex={-1} className="credits" aria-label="Générique de fin" onClose={onClose}
      onPointerDown={() => rate(5)} onPointerUp={() => rate(1)} onPointerCancel={() => rate(1)} onContextMenu={(e) => e.preventDefault()}>
      <div className="credits-roll" ref={roll}>
        <h2>{c.title}</h2>
        <dl>{c.roles.map(([role, who]) => <div key={role}><dt>{nb(role)}</dt><dd>{nb(who)}</dd></div>)}</dl>
        {c.end.map((t) => <p key={t}>{nb(t)}</p>)}
        <p className="credits-fin">Fin</p>
        {still && <p className="credits-last">{c.bonus}</p>}
      </div>
      {over && <p className="credits-bonus" role="status">{c.bonus}</p>}
      <p className="credits-foot">{!over && !still && <span>Appuie pour accélérer</span>}<button type="button" onClick={onClose}>Quitter la salle</button></p>
    </dialog>
  )
}
