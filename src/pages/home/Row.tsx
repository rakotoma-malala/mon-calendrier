// Une ligne d'agenda : l'heure, la couleur de la section, le titre (accueil et Journée).
import { ItemTitle } from '../../ItemTitle'
import { sectionById } from '../../sections'
import type { AgendaItem } from '../../agenda'
import { at, time } from './shared'

/** `day` : bandeau de la journée, l'heure ne veut rien dire ce jour-là */
export function Row({ item: it, day, past }: { item: AgendaItem; day?: boolean; past?: boolean }) {
  return (
    <div className={`fil-row taps${past ? ' past' : ''}`} style={{ '--c': sectionById(it.section).color } as React.CSSProperties}>
      <span className="fil-time">{it.kind === 'budget' ? '€' : day || it.allDay ? 'Jour' : time(at(it))}</span>
      <span className="fil-body">
        <span className="fil-title"><ItemTitle item={it} /></span>
        {it.detail && <span className="fil-detail">{it.detail}</span>}
      </span>
    </div>
  )
}
