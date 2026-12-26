// « Pokémon » : la mascotte surgit des hautes herbes. Un combat au tour par tour contre sa flemme.
import { useEffect, useRef, useState } from 'react'
import { nb } from '../../fun'
import { WILD_ACTS, wildTurn, type Wild as State, type WildAct } from '../../games'
import { calm, useTakeover } from './takeover'

const TYPE = 24, REST = 750, SHAKE = 620, FLY = 620 // ms : une lettre, la pause après une ligne, une secousse, le vol de la balle

export function Wild({ nick, onPlay, onClose }: { nick: string; onPlay: () => void; onClose: () => void }) {
  const box = useTakeover()
  const [w, setW] = useState<State>({ lazy: 100, caught: false })
  const [say, setSay] = useState<string[]>([`Un ${nick} sauvage apparaît !`])
  const [seen, setSeen] = useState(0)
  /** Balle en l'air ou posée : secousses prévues ; « open » = elle s'est rouverte */
  const [ball, setBall] = useState<{ shakes: number; closed: boolean }>()
  const [hit, setHit] = useState(0)
  const [fled, setFled] = useState(false)
  const timers = useRef<number[]>([])
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms))
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Le texte s'écrit lettre par lettre ; toucher la boîte le termine
  const line = say[0] ?? '', full = seen >= line.length, idle = say.length === 1 && full && !ball && !fled && !w.caught
  useEffect(() => {
    if (!full) { const t = setTimeout(() => setSeen((n) => (calm() ? line.length : n + 1)), TYPE); return () => clearTimeout(t) }
    if (say.length < 2) return
    const t = setTimeout(() => { setSay(say.slice(1)); setSeen(0) }, REST)
    return () => clearTimeout(t)
  }, [seen, say, full, line.length])
  const tell = (lines: string[]) => { setSay(lines); setSeen(0) }

  const act = (a: WildAct) => {
    if (!idle) return
    onPlay()
    const { next, lines, shakes } = wildTurn(w, a, nick)
    if (shakes === undefined) {
      tell([...lines, 'Que fais-tu ?'])
      return later(700, () => { setW(next); if (next.lazy < w.lazy) setHit((n) => n + 1) })
    }
    tell(lines.slice(0, 1))
    setBall({ shakes, closed: true })
    later(FLY + 500 + Math.max(1, shakes) * SHAKE, () => {
      if (next.caught) { setW(next); return tell(lines.slice(1)) }
      setBall(undefined); tell([...lines.slice(1), 'Que fais-tu ?'])
    })
  }
  const flee = () => { onPlay(); setFled(true); tell([`Tu prends la fuite. ${nick} aussi.`]); later(1700, onClose) }
  const face = w.lazy > 60 ? '😴' : w.lazy > 30 ? '😑' : '🙂'
  return (
    <dialog ref={box} tabIndex={-1} className="wild" aria-label="Rencontre sauvage" onClose={onClose}>
      <i className="wild-iris" aria-hidden="true" />
      <div className="wild-card">
        <p><b>{nick}</b><span>Nv. 26</span></p>
        <p className="wild-gauge"><small>Flemme</small><span role="meter" aria-label="Flemme restante" aria-valuenow={w.lazy} aria-valuemin={0} aria-valuemax={100}><i className={w.lazy > 50 ? '' : w.lazy > 22 ? 'mid' : 'low'} style={{ transform: `scaleX(${w.lazy / 100})` }} /></span></p>
      </div>
      <div className="wild-field" aria-hidden="true">
        <i className="wild-patch" />
        <span key={hit} className={`wild-face${hit ? ' hit' : ''}${ball ? ' in' : ''}${fled ? ' out' : ''}`}>{face}</span>
        {ball && <svg className={`wild-ball s${ball.shakes}`} viewBox="0 0 60 60"><circle className="low" cx="30" cy="30" r="27" /><path className="up" d="M3 30A27 27 0 0 1 57 30Z" /><path className="belt" d="M3 30H57" /><circle className="eye" cx="30" cy="30" r="8" /></svg>}
        <svg className="wild-grass" viewBox="0 0 390 60" preserveAspectRatio="none"><path d={`M0 60${Array.from({ length: 40 }, (_, i) => `L${i * 10} ${26 + ((i * 7) % 11)}L${i * 10 + 5} ${4 + ((i * 13) % 17)}`).join('')}L390 60Z`} /></svg>
      </div>
      <button type="button" className="wild-say" aria-live="polite" aria-label={nb(line)} onClick={() => setSeen(line.length)}>{nb(line).slice(0, seen)}</button>
      <div className="wild-acts">
        {w.caught ? <button type="button" className="wide" onClick={onClose}>Le ramener à ma demande</button> : (
          <>
            {WILD_ACTS.map(([a, label]) => <button type="button" key={a} disabled={!idle} onClick={() => act(a)}>{label}</button>)}
            <button type="button" className="wide" disabled={!idle} onClick={flee}>Fuir</button>
          </>
        )}
      </div>
    </dialog>
  )
}
