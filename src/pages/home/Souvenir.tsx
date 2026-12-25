// « Il y a un an » : une ligne sur l'accueil, le reste au toucher.
import { keyToDate } from '../../dates'
import type { Souvenir as Memory } from '../../yearAgo'
import { Nudge } from './Nudge'

export function Souvenir({ memory: m }: { memory: Memory }) {
  const [first, ...rest] = m.facts, date = keyToDate(m.day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <Nudge icon={first.icon} title={first.text} detail={m.label}>
      {rest.length > 0 && <>
        <ul className="souvenir">{rest.map((f) => <li key={f.text}><span aria-hidden="true">{f.icon}</span>{f.text}</li>)}</ul>
        <small className="muted">Le {date}</small>
      </>}
    </Nudge>
  )
}
