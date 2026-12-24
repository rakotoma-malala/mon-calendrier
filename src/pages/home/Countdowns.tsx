// Comptes à rebours : les événements perso cochés, du plus proche au plus loin.
import { useStore } from '../../store'
import { useItemEditor } from '../../ItemEditor'
import { useToday } from '../../clock'
import { dayKey, daysBetween } from '../../dates'

export function Countdowns() {
  const { data } = useStore()
  const { open } = useItemEditor()
  const day = useToday()
  const list = data.events.filter((e) => e.countdown && !e.repeat).map((e) => ({ e, left: daysBetween(day, dayKey(new Date(e.start))) })).filter((x) => x.left >= 0).sort((a, b) => a.left - b.left || a.e.start.localeCompare(b.e.start))
  if (!list.length) return null
  return (
    <div className="countdowns">
      {list.map(({ e, left }) => (
        <button type="button" key={e.id} onClick={() => open(e.id)}>
          <b>{left || 'Jour J'}</b><span>{left > 0 && <small>jour{left > 1 ? 's' : ''} avant</small>}<strong>{e.title}</strong></span>
        </button>
      ))}
    </div>
  )
}
