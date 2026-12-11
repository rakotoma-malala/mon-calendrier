import { useState } from 'react'
import { useStore } from '../store'
import { Header } from '../components'
import { addDays, dayKey, dayLabel, mondayOf } from '../dates'
import type { WorkTask } from '../types'

export default function Recap() {
  const { data } = useStore()
  const [copied, setCopied] = useState(false)
  const thisMon = mondayOf(new Date())
  const lastMon = addDays(thisMon, -7)
  const inRange = (t: WorkTask, from: Date, days: number) => t.date >= dayKey(from) && t.date < dayKey(addDays(from, days))

  const done = data.tasks.filter((t) => t.done && inRange(t, lastMon, 7))
  const planned = data.tasks.filter((t) => !t.done && inRange(t, lastMon, 14))
  const text = [
    `✅ Fait la semaine du ${dayLabel(lastMon)}`,
    ...(done.length ? done.map((t) => `- ${t.text}`) : ['- (rien de noté)']),
    '',
    `📋 Prévu cette semaine`,
    ...(planned.length ? planned.map((t) => `- ${t.text}`) : ['- (rien de prévu)']),
  ].join('\n')

  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <Header title="Récap du lundi" action={<button className="link" onClick={copy}>{copied ? 'Copié ✓' : 'Copier'}</button>} />
      <pre className="card recap">{text}</pre>
    </>
  )
}
