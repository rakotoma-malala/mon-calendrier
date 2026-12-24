import { useState } from 'react'
import { useStore } from '../store'
import { Header } from '../components'
import { addDays, dayKey, dayLabel, mondayOf } from '../dates'
import { useToday } from '../clock'
import type { WorkTask } from '../types'

export default function Recap() {
  const { data } = useStore()
  useToday()
  const [copied, setCopied] = useState(false)
  // Bascule le samedi : à partir du samedi, « cette semaine » = celle qui vient.
  const thisMon = mondayOf(addDays(new Date(), 2))
  const lastMon = addDays(thisMon, -7)
  const inRange = (t: WorkTask, from: Date, days: number) => t.date >= dayKey(from) && t.date < dayKey(addDays(from, days))

  const parts = [
    { icon: '✅', title: 'Fait', from: lastMon, tasks: data.tasks.filter((t) => t.done && inRange(t, lastMon, 7)), none: '(rien de noté)' },
    { icon: '📋', title: 'Prévu', from: thisMon, tasks: data.tasks.filter((t) => !t.done && inRange(t, lastMon, 14)), none: '(rien de prévu)' },
  ]
  const text = parts.map((p) => [`${p.icon} ${p.title} la semaine du ${dayLabel(p.from)}`, ...(p.tasks.length ? p.tasks.map((t) => `- ${t.text}`) : [`- ${p.none}`])].join('\n')).join('\n\n')

  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <Header title="Récap du lundi" action={<button className="primary" onClick={copy}>{copied ? 'Copié ✓' : 'Copier'}</button>} />
      {parts.map((p) => (
        <section key={p.title} className="card recap">
          <h2>{p.icon} {p.title} <small className="muted">semaine du {dayLabel(p.from)}</small></h2>
          {p.tasks.length ? <ul>{p.tasks.map((t) => <li key={t.id}>{t.text}</li>)}</ul> : <p className="muted">{p.none}</p>}
        </section>
      ))}
    </>
  )
}
