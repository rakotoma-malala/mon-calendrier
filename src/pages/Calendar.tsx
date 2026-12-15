import { useState } from 'react'
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { SECTIONS, sectionById } from '../sections'
import { dayKey, dayLabel, keyToDate, monthLabel, mondayOf, addDays, today } from '../dates'
import { Empty, Header, ItemRow } from '../components'
import type { SectionId } from '../types'
import { EventForm } from './Sorties'
import { TaskForm } from './Travail'

export default function Calendar() {
  const { data } = useStore()
  const agenda = useAgenda()
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(today())
  const [editing, setEditing] = useState<string | null>(null)
  const [taskDate, setTaskDate] = useState(today())
  const editTask = data.tasks.find((t) => t.id === editing)
  const { update } = useStore()
  const taskCheck = (id: string) => {
    const t = data.tasks.find((x) => x.id === id)
    return t && { done: t.done, toggle: () => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) })) }
  }
  const [adding, setAdding] = useState(false)
  const [filter, setFilter] = useState<SectionId | 'all'>('all')

  const on = (k: string) => agenda.day(k).all.filter((i) => filter === 'all' || i.section === filter)
  const start = mondayOf(month)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <>
      <Header title={monthLabel(month)} />
      <div className="row">
        <button onClick={() => shift(-1)}>‹</button>
        <select value={filter} onChange={(e) => setFilter(e.target.value as SectionId | 'all')}>
          <option value="all">Toutes les sections</option>
          {SECTIONS.map((s) => (
            <option key={s.id} value={s.id}>{s.emoji} {s.label}</option>
          ))}
        </select>
        <button onClick={() => shift(1)}>›</button>
      </div>
      <div className="grid">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="dow">{d}</span>)}
        {cells.map((d) => {
          const k = dayKey(d)
          const dots = [...new Set(on(k).map((i) => i.section))]
          return (
            <button
              key={k}
              className={`cell${d.getMonth() !== month.getMonth() ? ' out' : ''}${k === selected ? ' sel' : ''}${k === today() ? ' now' : ''}`}
              onClick={() => setSelected(k)}
            >
              {d.getDate()}
              <span className="dots">{dots.map((s) => <i key={s} style={{ background: sectionById(s).color }} />)}</span>
            </button>
          )
        })}
      </div>
      <div className="row">
        <h2 className="day grow">{dayLabel(keyToDate(selected))}</h2>
        {!adding && <button onClick={() => (setEditing(null), setAdding(true))}>＋ Tâche</button>}
      </div>
      {adding && <TaskForm key={'new-' + selected} date={selected} setDate={setSelected} onDone={() => setAdding(false)} />}
      {editing && data.events.some((e) => e.id === editing) && <EventForm editing={editing} onDone={setEditing} />}
      {editTask && <TaskForm key={editTask.id} compact date={taskDate} setDate={setTaskDate} editing={editTask} onDone={() => setEditing(null)} />}
      {on(selected).length ? (
        <ul className="list">{on(selected).map((it) => <ItemRow key={it.id} item={it} check={taskCheck(it.id)} onClick={data.events.some((e) => e.id === it.id) ? () => setEditing(it.id) : data.tasks.some((t) => t.id === it.id) ? () => { setTaskDate(data.tasks.find((t) => t.id === it.id)!.date); setEditing(it.id) } : undefined} />)}</ul>
      ) : (
        <Empty>Rien ce jour‑là.</Empty>
      )}
    </>
  )
}
