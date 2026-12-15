import { useState } from 'react'
import { useStore } from '../store'
import { agendaItems, budgetItems, itemsOnDay } from '../agenda'
import { SECTIONS, sectionById } from '../sections'
import { dayKey, dayLabel, keyToDate, monthLabel, mondayOf, addDays, today } from '../dates'
import { Empty, Header, ItemRow } from '../components'
import type { SectionId } from '../types'
import { EventForm } from './Sorties'

export default function Calendar() {
  const { data, sports } = useStore()
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(today())
  const [editing, setEditing] = useState<string | null>(null)
  const [filter, setFilter] = useState<SectionId | 'all'>('all')

  const until = dayKey(new Date(new Date().getFullYear() + 1, new Date().getMonth() + 1, 0))
  const items = [...agendaItems(data.events, sports), ...budgetItems(data.transactions ?? [], data.recurrings ?? [], today(), until)].sort((a, b) => a.start.localeCompare(b.start)).filter((i) => filter === 'all' || i.section === filter)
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
          const dots = [...new Set(itemsOnDay(items, k).map((i) => i.section))]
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
      <h2 className="day">{dayLabel(keyToDate(selected))}</h2>
      {editing && <EventForm editing={editing} onDone={setEditing} />}
      {itemsOnDay(items, selected).length ? (
        <ul className="list">{itemsOnDay(items, selected).map((it) => <ItemRow key={it.id} item={it} onClick={data.events.some((e) => e.id === it.id) ? () => setEditing(it.id) : undefined} />)}</ul>
      ) : (
        <Empty>Rien ce jour‑là.</Empty>
      )}
    </>
  )
}
