import { useTasks } from './tasks'
import { useItemEditor } from './ItemEditor'

/** Titre d'un élément d'agenda : case à cocher pour une tâche, toucher le titre pour modifier (tâche ou perso) */
export function TaskTitle({ id, title, emoji }: { id: string; title: string; emoji?: string }) {
  const tasks = useTasks()
  const editor = useItemEditor()
  const t = tasks.byId(id)
  const label = t ? title.replace(/^[✅⬜] /u, '') : <>{emoji ? `${emoji} ` : ''}{title}</>
  return (
    <>
      {t && <><button className="link task-box" aria-label={t.done ? 'Marquer à faire' : 'Marquer comme faite'} aria-pressed={t.done} onClick={(e) => (e.stopPropagation(), tasks.toggle(id))}><span key={String(t.done)} className={t.done ? 'check-pop' : undefined}>{t.done ? '✅' : '⬜'}</span></button>{' '}</>}
      {editor.editable(id) ? <span onClick={(e) => (e.stopPropagation(), editor.open(id))}>{label}</span> : label}
    </>
  )
}
