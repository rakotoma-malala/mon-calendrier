// Bascule rapide Bureau / Télétravail pour un jour ouvré (masquée week-end, férié, congé, RTT).
import { useWork } from '../../useWork'
import { statusOf } from '../../work'

export function TTToggle({ dayKey }: { dayKey: string }) {
  const [w, set] = useWork()
  const s = statusOf(w, dayKey)
  if (s !== 'bureau' && s !== 'tt') return null
  const pick = (v: 'bureau' | 'tt') => set((w) => {
    const days = { ...w.days }
    if (v === 'tt') days[dayKey] = 'tt'
    else delete days[dayKey]
    return { ...w, days }
  })
  return (
    <div className="seg tt-toggle" role="group" aria-label="Lieu de travail">
      <button className={s === 'bureau' ? 'on' : ''} onClick={() => pick('bureau')}>🏢 Bureau</button>
      <button className={s === 'tt' ? 'on' : ''} onClick={() => pick('tt')}>🏠 Télétravail</button>
    </div>
  )
}
