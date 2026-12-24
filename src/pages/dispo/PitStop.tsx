// « Box box » : arrêt au stand chronométré, sous le champ où la personne vient de l'écrire.
import { useEffect, useState } from 'react'
import { pitVerdict } from '../../fun'

export function PitStop({ face }: { face: string }) {
  const [goal] = useState(() => (Math.random() < 0.15 ? 4.3 + Math.random() * 2 : 1.85 + Math.random() * 1.1))
  const [t, setT] = useState(0)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const s = Math.min(goal, Math.max(0, (now - t0) / 1000))
      setT(s)
      if (s < goal) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [goal])
  const done = t >= goal
  return (
    <div className={`pit${done ? ' done' : ''}`}>
      <span className="pit-car" aria-hidden="true"><i>🛞</i><i>🛞</i><b>{done ? '😎' : face}</b><i>🛞</i><i>🛞</i></span>
      <strong>{t.toFixed(1).replace('.', ',')} s</strong>
      <small role="status">{done ? pitVerdict(goal) : 'Box, box. On change les pneus de la mascotte…'}</small>
    </div>
  )
}
