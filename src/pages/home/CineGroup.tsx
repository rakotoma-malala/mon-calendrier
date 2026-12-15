import { useState, type ReactNode } from 'react'
import type { AgendaItem } from '../../agenda'

/** Sortie ciné (récupérée automatiquement) : regroupée sur l'accueil pour ne pas noyer le reste */
export const isCinema = (i: AgendaItem) => i.id.startsWith('allocine-') || i.id.startsWith('tmdb-')

/** « 🎬 N sorties ciné ▸ » repliable ; `render` dessine chaque film comme la vue le fait déjà */
export function CineGroup({ items, render, className }: { items: AgendaItem[]; render: (i: AgendaItem) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  if (!items.length) return null
  return (
    <div className={className}>
      <button className="cine-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>🎬 {items.length} sortie{items.length > 1 ? 's' : ''} ciné</span>
        <span className={`jr-caret${open ? ' open' : ''}`}>›</span>
      </button>
      {open && items.map(render)}
    </div>
  )
}
