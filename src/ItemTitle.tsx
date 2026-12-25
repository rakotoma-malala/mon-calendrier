import type { AgendaItem } from './agenda'
import { Check, Tap } from './components'
import { useItemEditor } from './ItemEditor'
import { useTasks } from './tasks'

/** Titre d'une ligne d'agenda, puis la case à cocher d'une tâche, à droite ; toucher la ligne l'ouvre (`tap`). Le parent porte la classe `.taps` */
export function ItemTitle({ item }: { item: AgendaItem }) {
  const tasks = useTasks()
  return (
    <>
      <Tap act={useItemEditor().tap(item)}>{item.title}</Tap>
      {item.kind === 'tache' && <Check done={!!item.done} toggle={() => tasks.toggle(item.id)} />}
    </>
  )
}
