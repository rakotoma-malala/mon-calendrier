// Drapeau à damier quand la dernière tâche du jour est cochée.
import { useEffect, useRef, useState } from 'react'
import { useStore } from './store'
import { useToday } from './clock'
import { finishLine, tally, type Tally } from './tasks'

export function Finish() {
  const { data } = useStore()
  const day = useToday()
  const prev = useRef<Tally>(undefined)
  const [show, setShow] = useState<{ n: number; total: number }>()
  useEffect(() => {
    const now = tally(data.tasks, day)
    if (prev.current && finishLine(prev.current, now)) setShow({ n: Date.now(), total: now.total })
    prev.current = now
  }, [data.tasks, day])
  useEffect(() => {
    if (!show) return
    const t = setTimeout(() => setShow(undefined), 2600)
    return () => clearTimeout(t)
  }, [show])
  if (!show) return null
  return (
    <div className="finish" key={show.n} role="status">
      <i aria-hidden="true" />
      <p><b>Arrivée !</b><span>{show.total === 1 ? 'Ta tâche du jour est faite' : `Tes ${show.total} tâches du jour sont faites`}</span></p>
    </div>
  )
}
