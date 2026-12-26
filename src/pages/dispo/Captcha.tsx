// « Robot » : trois grilles à cocher où rien ne convient jamais. À la fin, la page laisse passer par pitié.
import { useEffect, useRef, useState } from 'react'
import { nb } from '../../fun'
import { captchas } from '../../games'
import { useTakeover } from './takeover'

export function Captcha({ nick, onPlay, onClose }: { nick: string; onPlay: () => void; onClose: () => void }) {
  const box = useTakeover()
  const [grids] = useState(() => captchas(nick))
  const [n, setN] = useState(0)
  const [on, setOn] = useState<ReadonlySet<number>>(new Set())
  const [said, setSaid] = useState<string>()
  const wait = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(wait.current), [])
  const g = grids[n]

  const next = () => { clearTimeout(wait.current); setSaid(undefined); setOn(new Set()); setN((i) => i + 1) }
  const check = () => {
    if (said) return next()
    onPlay()
    setSaid(on.size ? g.some : g.none)
    wait.current = window.setTimeout(next, 3200)
  }
  return (
    <dialog ref={box} tabIndex={-1} className="captcha" aria-label="Preuve d’humanité" onClose={onClose}>
      {g ? (
        <div className="captcha-card">
          <header><small>Contrôle {n + 1} sur {grids.length}</small><b>{g.ask}</b><span>{g.under}</span></header>
          <div className={`captcha-grid${said ? ' off' : ''}`}>
            {g.tiles.map(([e, t], i) => (
              <button type="button" key={i} className={on.has(i) ? 'on' : ''} aria-pressed={on.has(i)} aria-label={`Image ${i + 1}${t && `, ${t}`}`}
                onClick={() => { if (said) return; const s = new Set(on); if (!s.delete(i)) s.add(i); setOn(s) }}><span aria-hidden="true">{e}</span>{t && <small>{nb(t)}</small>}</button>
            ))}
          </div>
          <p className="captcha-say" role="status">{said && nb(said)}</p>
          <button type="button" className="captcha-go" onClick={check}>{said ? 'Suivant' : on.size ? 'Vérifier' : 'Aucune image'}</button>
          <button type="button" className="link" onClick={onClose}>D’accord, je suis un robot</button>
        </div>
      ) : (
        <div className="captcha-card end">
          <p className="captcha-tick" role="status"><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="9" /><path pathLength="1" d="M11 21L18 28L30 13" /></svg><b>Je ne suis pas un robot</b></p>
          <p>Un robot aurait abandonné à la première grille. Allez, passe.</p>
          <button type="button" className="captcha-go" onClick={onClose}>Reprendre ma demande</button>
        </div>
      )}
    </dialog>
  )
}
