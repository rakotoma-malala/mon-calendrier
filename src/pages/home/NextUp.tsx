// La prochaine chose à faire : son objet en chrome sur l'eau, et le temps qu'il reste en très grand.
// Avec un temps de trajet, il compte jusqu'à l'heure de partir (`nextMove`).
import { useAgenda } from '../../useAgenda'
import { useMinute } from '../../clock'
import { useItemEditor } from '../../ItemEditor'
import { pressable } from '../../components'
import { useScene } from '../../decor/Decor'
import { bare } from '../../sections'
import { objectOf, type Scene } from '../../decor/scene'
import { Space } from '../../decor/Space'
import { detailOf, type AgendaItem } from '../../agenda'
import { leavingSoon, nextMove, travelLabel, type Next } from '../../travel'
import { at, dayName, sameDay, time } from './shared'

/**
 * Ce que montre le panneau (`undefined` : rien à l'horizon ; `null` : pas de panneau).
 * `second` : une grande carte (billet, direct) occupe déjà le haut ; le panneau ne passe devant qu'à l'approche du départ
 */
export function useNextUp(second: boolean): Next<AgendaItem> | null | undefined {
  useMinute()
  const agenda = useAgenda(), now = new Date()
  // Pas encore commencé, avec une heure ; ni ligne du budget, ni sortie ciné, ni tâche déjà cochée
  const next = nextMove(agenda.upcoming(now).filter((i) => i.kind !== 'budget' && i.kind !== 'cine' && !i.allDay && !i.done), now)
  // Un billet a déjà sa grande carte
  if (second && (!leavingSoon(next, now) || next?.item.bits?.ticket || next?.item.kind === 'billet')) return null
  return next
}

const EMPTY: Scene = { kind: 'objet', object: 'goutte' }
/** L'objet de la prochaine chose, et le temps qu'il reste en très grand derrière */
function sceneOf({ item, leave, at: until }: Next<AgendaItem>, now: Date): Scene & { kind: 'objet' } {
  return { kind: 'objet', object: objectOf(item), word: leave && until <= now ? 'Go' : { until: until.getTime() } }
}

export function NextUp({ next }: { next: ReturnType<typeof useNextUp> }) {
  const { tap } = useItemEditor()
  useMinute()
  const now = new Date(), scene = next && sceneOf(next, now)
  useScene(next === null ? undefined : scene ?? EMPTY)
  if (next === null) return null
  if (!next || !scene) return <><Space /><section className="ev"><h2>Rien à l’horizon</h2><p>La piste est libre. Ajoute quelque chose juste en dessous.</p></section></>
  const { item, leave } = next, d = at(item), late = leave && next.at <= now
  const open = tap(item)!, detail = detailOf(item.bits, ['leave'])
  return (
    <>
      <Space word={scene.word} />
      <section className="ev" onClick={open} {...pressable(open)}>
        {leave && !late && <p>avant de partir</p>}
        <h2>{bare(item.title)}</h2>
        <p>{[`${sameDay(d, now) ? 'Aujourd’hui' : dayName(d)} à ${time(d)}`, detail].filter(Boolean).join(' · ')}</p>
        {item.travel && <p className="ev-go">{late ? 'C’est l’heure de partir' : leave ? `Pars à ${time(next.at)}` : 'En route'} ({travelLabel(item.travel)} de trajet)</p>}
      </section>
    </>
  )
}
