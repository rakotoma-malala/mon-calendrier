// Mode sans spoil à l'écran : l'interrupteur, « tout voir », et le voile sur les classements (règles : `src/spoil.ts`).
import { useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { gives, spoilOps } from '../spoil'
import type { SportEvent } from '../types'

/** `short` : le nom seul (sections de sport) ; l'explication est dans les réglages */
export function SpoilSwitch({ short }: { short?: boolean }) {
  const { data, update } = useStore()
  return (
    <label className="check spoil"><input type="checkbox" checked={!!data.spoil} onChange={(e) => { const on = e.target.checked; update((d) => (on ? spoilOps.on(d, new Date()) : spoilOps.off(d))) }} />
      <span className="grow">🙈 Sans spoil{!short && <small className="muted block">Cache les résultats foot, esport, F1 et MotoGP des 7 derniers jours, partout dans l’app.</small>}</span></label>
  )
}

/** Tous les résultats cachés de la liste d'un coup */
export function RevealAll({ ids }: { ids: string[] }) {
  const { update } = useStore()
  if (ids.length < 2) return null
  return <button type="button" className="add-wide" onClick={() => update((d) => spoilOps.reveal(d, ids), 'Résultats affichés')}>Voir les {ids.length} résultats cachés</button>
}

/** Classements, forme et actus : ils donneraient le résultat d'un match pas encore vu */
export function SpoilGate({ section, children }: { section: SportEvent['section']; children: ReactNode }) {
  const { data, sports } = useStore()
  const [open, setOpen] = useState(false)
  if (open || !gives(sports, data.spoil, section, new Date())) return children
  return (
    <section className="card stack">
      <h2>🙈 Page cachée</h2>
      <p className="muted">Il y a un résultat que tu n’as pas encore vu, et cette page pourrait te le dire.</p>
      <button type="button" className="primary" onClick={() => setOpen(true)}>Ouvrir quand même</button>
    </section>
  )
}
