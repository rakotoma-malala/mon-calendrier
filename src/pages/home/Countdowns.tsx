// Comptes à rebours : les événements perso cochés, du plus proche au plus loin.
import { useItemEditor } from '../../ItemEditor'
import type { Countdown } from '../../homeCards'

export function Countdowns({ list }: { list: Countdown[] }) {
  const { open } = useItemEditor()
  return (
    <div className="countdowns">
      {list.map(({ event: e, left }) => (
        <button type="button" key={e.id} onClick={() => open(e.id)}>
          <b>{left || 'Jour J'}</b><span>{left > 0 && <small>jour{left > 1 ? 's' : ''} avant</small>}<strong>{e.title}</strong></span>
        </button>
      ))}
    </div>
  )
}
