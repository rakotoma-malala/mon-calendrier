// « Valo » : un contre cinq. Cinq cibles à toucher le plus vite possible ; un tir à côté coûte du temps.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { nb } from '../../fun'
import { clutchVerdict, fmtClutch, MISS, nextSpot, TARGETS, type Spot } from '../../games'
import { useTakeover } from './takeover'

const REACH = 48 // px : un doigt est plus gros qu'une souris

export function Clutch({ onPlay, onAdd, onClose }: { onPlay: () => void; onAdd: (ms: number) => void; onClose: () => void }) {
  const box = useTakeover()
  const arena = useRef<HTMLDivElement>(null), clock = useRef<HTMLSpanElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const t0 = useRef(0)
  const lost = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'wait' | 'play' | 'done'>('ready')
  const [down, setDown] = useState(0)
  const [spot, setSpot] = useState<Spot>()
  const [marks, setMarks] = useState<{ n: number; x: number; y: number; hit: boolean }[]>([])
  const [ms, setMs] = useState(0)
  /** Boutons montrés un instant après : le dernier toucher n'en active aucun */
  const [ready, setReady] = useState(false)
  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (phase !== 'play') return
    let raf = 0
    const tick = (now: number) => { if (clock.current) clock.current.textContent = fmtClutch(Math.max(0, now - t0.current) + lost.current); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const go = () => {
    setPhase('wait'); setDown(0); setMarks([]); setReady(false); setSpot(undefined); lost.current = 0
    timer.current = window.setTimeout(() => { setSpot(nextSpot(undefined)); setPhase('play'); t0.current = performance.now() }, 700 + Math.random() * 900)
  }
  const fire = (e: PointerEvent) => {
    if ((e.target as Element).closest('button')) return
    if (phase === 'ready') return go()
    if (phase !== 'play' || !spot) return
    const r = arena.current!.getBoundingClientRect(), at = { x: e.clientX - r.left, y: e.clientY - r.top }
    const hit = Math.hypot(at.x - spot.x * r.width, at.y - spot.y * r.height) < REACH
    setMarks((l) => [...l.slice(-3), { n: e.timeStamp, ...(hit ? { x: spot.x * r.width, y: spot.y * r.height } : at), hit }])
    if (!hit) { lost.current += MISS; return }
    onPlay()
    setDown(down + 1)
    if (down + 1 < TARGETS) return setSpot(nextSpot(spot))
    setSpot(undefined); setMs(performance.now() - t0.current + lost.current); setPhase('done')
    timer.current = window.setTimeout(() => setReady(true), 600)
  }
  return (
    <dialog ref={box} tabIndex={-1} className={`game clutch ${phase}`} aria-label="Un contre cinq" onClose={onClose} onPointerDown={fire}>
      <div className="clutch-top">
        <b>1</b><span ref={clock}>{phase === 'done' ? fmtClutch(ms) : 'contre'}</span>
        <ol aria-label={`${TARGETS - down} restants`}>{Array.from({ length: TARGETS }, (_, i) => <li key={i} className={i < down ? 'out' : ''} />)}</ol>
      </div>
      <div className="clutch-arena" ref={arena}>
        {spot && <i key={down} className="target" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }} />}
        {marks.map((m) => <i key={m.n} className={m.hit ? 'hit' : 'miss'} style={{ left: m.x, top: m.y }}>{!m.hit && '+0,2'}</i>)}
        {phase !== 'play' && (
          <div className="game-msg" role="status">
            {phase === 'done' ? <><b>Clutch</b><p>{clutchVerdict(ms)}</p></>
              : phase === 'wait' ? <b>Chut…</b> : <><b>Dernier en vie</b><p>{nb('Ils sont cinq. Vise bien : un tir à côté coûte du temps. Touche l’écran pour commencer.')}</p></>}
          </div>
        )}
      </div>
      <div className="game-acts">
        {ready && <button type="button" className="primary" onClick={go}>Rejouer le round</button>}
        {ready && <button type="button" onClick={() => onAdd(ms)}>Mettre mon temps dans ma demande</button>}
        {(phase === 'ready' || ready) && <button type="button" className="link" onClick={onClose}>Retour au lobby</button>}
      </div>
    </dialog>
  )
}
