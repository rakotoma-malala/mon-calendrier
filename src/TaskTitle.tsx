import { useStore } from './store'

/** Titre d'un élément d'agenda ; pour une tâche Travail, case à cocher en un toucher */
export function TaskTitle({ id, title, emoji }: { id: string; title: string; emoji?: string }) {
  const { data, update } = useStore()
  const t = data.tasks.find((x) => x.id === id)
  if (!t) return <>{emoji ? `${emoji} ` : ''}{title}</>
  const toggle = () => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }))
  return (
    <>
      <button className="link check" onClick={(e) => (e.stopPropagation(), toggle())}>{t.done ? '✅' : '⬜'}</button> {title.replace(/^[✅⬜] /u, '')}
    </>
  )
}
