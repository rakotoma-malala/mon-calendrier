// Temps de trajet d'un événement ou d'un billet, et l'heure de partir qui en découle (règles : `src/travel.ts`).
import { leaveLabel, travelLabel, TRAVELS } from '../travel'

export function TravelField({ value, onChange, start }: { value?: number; onChange: (n: number | undefined) => void; /** Début, pour dire quand partir */ start?: string }) {
  const go = start && value ? leaveLabel({ start, travel: value }) : undefined
  return (
    <label className="muted">Trajet (facultatif)
      <select value={value ?? ''} onChange={(e) => onChange(Number(e.target.value) || undefined)}>
        <option value="">Pas de trajet</option>
        {[...new Set([...TRAVELS, ...(value ? [value] : [])])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{travelLabel(m)}</option>)}
      </select>
      {go && <span>🚗 {go}</span>}
    </label>
  )
}
