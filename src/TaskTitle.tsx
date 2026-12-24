import { useTasks } from './tasks'
import { useItemEditor } from './ItemEditor'
import { bareTitle, Check } from './components'

/** Titre d'un élément d'agenda : case à cocher pour une tâche, toucher le titre pour modifier (tâche ou perso) */
export function TaskTitle({ id, title, emoji }: { id: string; title: string; emoji?: string }) {
  const tasks = useTasks()
  const editor = useItemEditor()
  const t = tasks.byId(id)
  const label = t ? bareTitle(title) : <>{emoji ? `${emoji} ` : ''}{title}</>
  return (
    <>
      {t && <Check done={t.done} toggle={() => tasks.toggle(id)} />}
      {editor.editable(id) ? <span onClick={(e) => (e.stopPropagation(), editor.open(id))}>{label}</span> : label}
    </>
  )
}
