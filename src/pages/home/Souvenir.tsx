// « Il y a un an » : une ligne sur l'accueil, le reste au toucher.
import { keyToDate } from '../../dates'
import type { Souvenir as Memory } from '../../yearAgo'

export function Souvenir({ memory: m }: { memory: Memory }) {
  const [first, ...rest] = m.facts, date = keyToDate(m.day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const head = <><span aria-hidden="true">{first.icon}</span><span className="grow"><small className="muted block">{m.label}</small><b>{first.text}</b></span></>
  return rest.length ? (
    <details className="card souvenir">
      <summary>{head}<small className="muted">+{rest.length}</small></summary>
      <ul>{rest.map((f) => <li key={f.text}><span aria-hidden="true">{f.icon}</span>{f.text}</li>)}</ul>
      <small className="muted">Le {date}</small>
    </details>
  ) : <section className="card souvenir"><div className="souvenir-one">{head}</div></section>
}
