import type { AgendaItem } from './agenda'
import { Check, Tap } from './components'
import { useItemEditor } from './ItemEditor'
import { titled } from './sections'
import { useTasks } from './tasks'

/** Titre d'une ligne d'agenda (`emoji` : avec celui de sa section) : case à cocher pour une tâche ; toucher la ligne l'ouvre (`tap`). Le parent porte la classe `.taps` */
export function ItemTitle({ item, emoji }: { item: AgendaItem; emoji?: boolean }) {
  const tasks = useTasks()
  const task = item.kind === 'tache'
  return (
    <>
      {task && <Check done={!!item.done} toggle={() => tasks.toggle(item.id)} />}
      <Tap act={useItemEditor().tap(item)}>{emoji && !task ? titled(item) : item.title}</Tap>
    </>
  )
}
