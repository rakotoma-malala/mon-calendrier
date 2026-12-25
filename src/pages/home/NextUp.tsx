// Panneau de stand : la prochaine chose à faire et le temps qu'il reste, comme montré aux pilotes au muret.
// C'est le seul bloc plein de l'accueil. Ses couleurs disent ce qu'il montre : match du PSG, course, anniversaire du jour.
// Avec un temps de trajet, il compte jusqu'à l'heure de partir (`nextMove`).
import { useAgenda } from '../../useAgenda'
import { isPsg, specialDay } from '../../special'
import { useStore } from '../../store'
import { useMinute, useToday } from '../../clock'
import { useItemEditor } from '../../ItemEditor'
import { pressable } from '../../components'
import { Rolling } from '../../Rolling'
import { detailOf } from '../../agenda'
import { leavingSoon, nextMove, travelLabel } from '../../travel'
import { at, countdown, dayName, sameDay, time } from './shared'

/** `second` : une grande carte (billet, direct) occupe déjà le haut ; le panneau ne passe devant qu'à l'approche du départ */
export function NextUp({ second }: { second: boolean }) {
  useMinute()
  const agenda = useAgenda()
  const { tap } = useItemEditor()
  const { sports } = useStore()
  const special = specialDay(useToday(), sports)?.kind ?? ''
  const now = new Date()
  // Pas encore commencé, avec une heure ; ni ligne du budget, ni sortie ciné, ni tâche déjà cochée
  const next = nextMove(agenda.upcoming(now).filter((i) => i.kind !== 'budget' && i.kind !== 'cine' && !i.allDay && !i.done), now)
  // Un billet a déjà sa grande carte
  if (second && (!leavingSoon(next, now) || next?.item.bits?.ticket || next?.item.kind === 'billet')) return null
  if (!next) return (
    <section className={`board ${special}`}><div className="board-in"><div className="board-text"><strong>Rien à l’horizon</strong><small>La piste est libre. Ajoute quelque chose juste en dessous.</small></div></div></section>
  )
  const { item, leave } = next, d = at(item), late = leave && next.at <= now
  const look = late ? 'go' : item.section === 'moto' ? 'gp' : item.section === 'foot' && isPsg(item.title) ? 'psg' : special === 'fete' ? special : ''
  const open = tap(item)!, detail = detailOf(item.bits, ['leave'])
  return (
    <section className={`board ${look}`} onClick={open} {...pressable(open)}>
      <div className="board-in">
        <div className="board-text">
          <span className="board-kicker">{sameDay(d, now) ? 'Aujourd’hui' : dayName(d)} à {time(d)}</span>
          <strong>{item.title}</strong>
          {item.travel && <span className="board-go">{late ? 'C’est l’heure de partir' : leave ? `Pars à ${time(next.at)}` : 'En route'} <small>({travelLabel(item.travel)} de trajet)</small></span>}
          {detail && <small>{detail}</small>}
        </div>
        <b className="board-time">{late ? 'Go' : <Rolling>{countdown(next.at, now)}</Rolling>}{leave && !late && <small>avant de partir</small>}</b>
      </div>
    </section>
  )
}
