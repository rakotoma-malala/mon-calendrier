import { useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { addDays, dayKey, dayLabel, keyToDate, today } from '../dates'

export default function Travail() {
  const { data, update } = useStore()
  const [date, setDate] = useState(today())
  const [text, setText] = useState('')
  const isFuture = date > today()

  const add = () => {
    if (!text.trim()) return
    update((d) => ({ ...d, tasks: [...d.tasks, { id: uid(), date, text: text.trim(), done: !isFuture }] }))
    setText('')
  }
  const toggle = (id: string) => update((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }))
  const remove = (id: string) => update((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }))
  const list = data.tasks.filter((t) => t.date === date)
  const go = (n: number) => setDate(dayKey(addDays(keyToDate(date), n)))

  return (
    <>
      <div className="row">
        <button onClick={() => go(-1)}>‹</button>
        <strong className="grow center">{dayLabel(keyToDate(date))}</strong>
        <button onClick={() => go(1)}>›</button>
      </div>
      <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={isFuture ? 'Tâche prévue' : "Ce que j'ai fait"} />
        <button>Ajouter</button>
      </form>
      {list.length ? (
        <ul className="tasks">
          {list.map((t) => (
            <li key={t.id}>
              <button className="link" onClick={() => toggle(t.id)}>{t.done ? '✅' : '⬜'}</button>
              <span className="grow">{t.text}</span>
              <button className="link danger" onClick={() => remove(t.id)}>✕</button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Aucune tâche ce jour‑là.</Empty>
      )}
    </>
  )
}
