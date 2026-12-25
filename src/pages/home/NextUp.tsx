// Panneau de stand : le prochain événement et le temps qu'il reste, comme montré aux pilotes au muret.
import { useAgenda } from '../../useAgenda'
import { sectionById } from '../../sections'
import { useMinute } from '../../clock'
import { useItemEditor } from '../../ItemEditor'
import { pressable } from '../../components'
import { at, countdown, dayName, sameDay, time } from './shared'

export function NextUp() {
  useMinute()
  const agenda = useAgenda()
  const { tap } = useItemEditor()
  const now = new Date()
  // Le prochain qui n'a pas commencé, avec une heure ; ni ligne du budget, ni sortie ciné, ni tâche déjà cochée
  const next = agenda.upcoming(now).find((i) => i.kind !== 'budget' && i.kind !== 'cine' && !i.allDay && at(i) >= now && !i.done)
  if (!next) return (
    <section className="board"><div className="board-in"><div className="board-text"><strong>Rien à l’horizon</strong><small>La piste est libre. Ajoute quelque chose juste au-dessus.</small></div></div></section>
  )
  const s = sectionById(next.section), d = at(next)
  const open = tap(next)!
  return (
    <section className="board" style={{ '--c': s.color } as React.CSSProperties} onClick={open} {...pressable(open)}>
      <div className="board-in">
        <div className="board-text">
          <span className="board-kicker">{s.emoji} {sameDay(d, now) ? 'Aujourd’hui' : dayName(d)} à {time(d)}</span>
          <strong>{next.title}</strong>
          {next.detail && <small>{next.detail}</small>}
        </div>
        <b className="board-time">{countdown(d, now)}</b>
      </div>
    </section>
  )
}
