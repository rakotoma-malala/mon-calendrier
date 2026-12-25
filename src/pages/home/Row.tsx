// Une ligne d'agenda : l'heure, la couleur de la section, le titre (accueil et Journée).
import { ItemTitle } from '../../ItemTitle'
import { sectionById } from '../../sections'
import type { AgendaItem } from '../../agenda'
import { at, time } from './shared'

/** `day` : bandeau de la journée, l'heure ne veut rien dire ce jour-là */
export function Row({ item: it, day, late, past }: { item: AgendaItem; day?: boolean; /** D'un jour d'avant : sa date à la place de l'heure */ past?: boolean; /** Tâche pas faite, heure passée */ late?: boolean }) {
  return (
    <div className="fil-row taps" style={{ '--c': sectionById(it.section).color } as React.CSSProperties}>
      <span className="fil-time">{past ? it.start.slice(5, 10).split('-').reverse().join('/') : it.kind === 'budget' ? '€' : day || it.allDay ? 'Jour' : time(at(it))}</span>
      <span className="fil-body">
        <span className="fil-title"><ItemTitle item={it} /></span>
        {(late || it.detail) && <span className="fil-detail">{late && <b className="late">En retard</b>}{late && it.detail && ' · '}{it.detail}</span>}
      </span>
    </div>
  )
}
