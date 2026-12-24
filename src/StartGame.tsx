// Jeu caché : les cinq feux s'allument, s'éteignent au hasard, il faut toucher l'écran le plus vite possible.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { fmtReaction, startVerdict } from './fun'

export function StartGame({ best, rival, onResult, onAdd, onClose }: {
  best?: number
  /** Temps à battre (envoyé par quelqu'un depuis le lien partagé) */
  rival?: { name: string; ms: number }
  onResult: (ms: number) => void
  /** Page partagée : mettre le record dans la demande */
  onAdd?: (ms: number) => void
  onClose: () => void
}) {
  const box = useRef<HTMLDialogElement>(null)
  const timers = useRef<number[]>([])
  const out = useRef(0) // instant où l'extinction est à l'écran (0 = pas encore)
  const [lit, setLit] = useState(0)
  const [phase, setPhase] = useState<'lights' | 'go' | 'done'>('lights')
  /** Temps mesuré ; null = faux départ */
  const [ms, setMs] = useState<number | null>(null)
  /** Boutons montrés un instant après le résultat : sinon le même toucher active celui qui apparaît sous le doigt */
  const [ready, setReady] = useState(false)

  const stop = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const start = useCallback(() => {
    stop()
    out.current = 0
    setLit(0); setPhase('lights'); setMs(null); setReady(false)
    const at = (t: number, f: () => void) => timers.current.push(window.setTimeout(f, t))
    for (let n = 1; n <= 5; n++) at(400 + n * 800, () => setLit(n))
    at(4400 + 700 + Math.random() * 2600, () => {
      setLit(0); setPhase('go')
      // Chrono lancé quand l'image « feux éteints » est vraiment affichée
      requestAnimationFrame(() => requestAnimationFrame((t) => { out.current = t }))
    })
  }, [])
  useEffect(() => {
    if (!box.current!.open) box.current!.showModal()
    start()
    return stop
  }, [start])

  const tap = (e: PointerEvent) => {
    if (phase === 'done' || (e.target as Element).closest('button')) return
    stop()
    const t = out.current ? e.timeStamp - out.current : 0
    const ok = phase === 'go' && t >= 100 // moins de 0,1 s : deviné, pas réagi
    setLit(ok ? 0 : 5); setPhase('done'); setMs(ok ? t : null)
    timers.current.push(window.setTimeout(() => setReady(true), 500))
    if (ok) onResult(t)
  }
  return (
    <dialog ref={box} className="game" aria-label="Départ arrêté" onPointerDown={tap} onClose={onClose}>
      <p className="game-top">Départ arrêté</p>
      <div className={`lights play${phase === 'done' && ms === null ? ' false' : ''}`} aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= lit ? 'on' : ''} />)}</div>
      <div className="game-msg" role="status">
        {phase === 'done' ? <><b>{ms === null ? 'Faux départ' : fmtReaction(ms)}</b><p>{startVerdict(ms)}</p></>
          : <><b>{phase === 'go' ? 'GO !' : 'Attends…'}</b><p>Touche l’écran dès que les feux s’éteignent.</p></>}
      </div>
      <p className="game-best">{[best !== undefined && `Ton record : ${fmtReaction(best)}`, rival && (best !== undefined && best < rival.ms ? `${rival.name} est derrière (${fmtReaction(rival.ms)})` : `À battre : ${rival.name}, ${fmtReaction(rival.ms)}`)].filter(Boolean).join(' · ') || '\u00a0'}</p>
      <div className="game-acts">
        {ready && <button type="button" className="primary" onClick={start}>Rejouer</button>}
        {ready && onAdd && best !== undefined && <button type="button" onClick={() => onAdd(best)}>Mettre mon record dans ma demande</button>}
        <button type="button" className="link" onClick={onClose}>Retour au stand</button>
      </div>
    </dialog>
  )
}
