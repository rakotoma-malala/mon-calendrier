// « Box box » : arrêt au stand, sous le champ où la personne vient de l'écrire. Quatre roues, deux gestes chacune : on enlève, on remet.
import { useEffect, useRef, useState } from 'react'
import { pitVerdict } from '../../fun'

const WHEELS = ['avant gauche', 'avant droite', 'arrière gauche', 'arrière droite'] as const

export function PitStop({ face }: { face: string }) {
  /** Par roue : 0 usée, 1 enlevée, 2 neuve */
  const [wheels, setWheels] = useState([0, 0, 0, 0])
  const [t, setT] = useState(0)
  const [running, setRunning] = useState(false)
  const t0 = useRef(0)
  const done = wheels.every((w) => w === 2)
  useEffect(() => {
    if (!running) return
    let raf = 0
    const tick = (now: number) => { setT(Math.max(0, (now - t0.current) / 1000)); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    // Parti sans finir : le chrono ne tourne pas toute la journée
    const stop = setTimeout(() => setRunning(false), 30000)
    return () => { cancelAnimationFrame(raf); clearTimeout(stop) }
  }, [running])
  const work = (i: number) => {
    if (done || wheels[i] === 2) return
    if (!running) { t0.current = performance.now() - t * 1000; setRunning(true) } // le chrono part au premier geste
    const next = wheels.map((w, k) => (k === i ? w + 1 : w))
    setWheels(next)
    if (next.every((w) => w === 2)) { setT((performance.now() - t0.current) / 1000); setRunning(false) }
  }
  const wheel = (i: number) => (
    <button type="button" key={i} className={`w${wheels[i]}`} aria-label={`Roue ${WHEELS[i]}${wheels[i] === 2 ? ', changée' : ''}`} onPointerDown={() => work(i)} onClick={(e) => { if (e.detail === 0) work(i) }}>
      <i aria-hidden="true">🛞</i>
    </button>
  )
  return (
    <div className={`pit${done ? ' done' : ''}`}>
      <div className="pit-car">
        {wheel(0)}{wheel(1)}<b aria-hidden="true">{done ? '😎' : face}</b>{wheel(2)}{wheel(3)}
      </div>
      <strong>{t.toFixed(1).replace('.', ',')} s</strong>
      <small role="status">{done ? pitVerdict(t) : 'Box, box. On change les pneus de la mascotte… Deux coups par roue.'}</small>
      {done && <button type="button" className="link" onClick={() => { setWheels([0, 0, 0, 0]); setT(0) }}>Recommencer l’arrêt</button>}
    </div>
  )
}
