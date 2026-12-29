// Bascule rapide Bureau / Télétravail pour un jour ouvré (masquée week-end, férié, et congé ou RTT toute la journée).
import { useWork } from '../../useWork'
import { placeMark, statusOf, withStatus } from '../../work'

export function TTToggle({ dayKey }: { dayKey: string }) {
  const [w, set] = useWork()
  const s = statusOf(w, dayKey)
  if (s !== 'bureau' && s !== 'tt') return null
  const pick = (v: 'bureau' | 'tt') => set((w) => withStatus(w, { [dayKey]: placeMark(w, dayKey, v) }))
  return (
    <div className="seg tt-toggle" role="group" aria-label="Lieu de travail">
      <button type="button" aria-pressed={s === 'bureau'} className={s === 'bureau' ? 'on' : ''} onClick={() => pick('bureau')}>Bureau</button>
      <button type="button" aria-pressed={s === 'tt'} className={s === 'tt' ? 'on' : ''} onClick={() => pick('tt')}>Télétravail</button>
    </div>
  )
}
