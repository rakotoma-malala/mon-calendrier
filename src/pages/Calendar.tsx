import { useState } from 'react'
import { useAgenda } from '../useAgenda'
import { SECTIONS, sectionById } from '../sections'
import { dayKey, dayLabel, keyToDate, monthLabel, mondayOf, addDays, today } from '../dates'
import { Empty, Header, ItemRow } from '../components'
import type { SectionId } from '../types'
import { useItemEditor } from '../ItemEditor'
import { RequestsBanner, ShareSettings } from '../RequestsBanner'
import { useTasks } from '../tasks'

export default function Calendar() {
  const agenda = useAgenda()
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(today())
  const editor = useItemEditor()
  const [sharing, setSharing] = useState(false)
  const tasks = useTasks()
  const taskCheck = (id: string) => {
    const t = tasks.byId(id)
    return t && { done: t.done, toggle: () => tasks.toggle(id) }
  }
  const [filter, setFilter] = useState<SectionId | 'all' | 'vie'>('vie')

  const on = (k: string) => agenda.day(k).all.filter((i) => filter === 'all' || i.section === filter || (filter === 'vie' && (i.section === 'sorties' || i.section === 'travail')))
  const start = mondayOf(month)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <>
      <Header title={monthLabel(month)} action={<button className="link" onClick={() => setSharing(!sharing)}>🔗</button>} />
      <RequestsBanner />
      {sharing && <ShareSettings />}
      <div className="row">
        <button onClick={() => shift(-1)}>‹</button>
        <select value={filter} onChange={(e) => setFilter(e.target.value as SectionId | 'all' | 'vie')}>
          <option value="all">Toutes les sections</option>
          <option value="vie">🙋💼 Perso + Travail</option>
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
        <button onClick={() => editor.create('tache', selected)}>＋ Tâche</button>
        <button onClick={() => editor.create('perso', selected)}>＋ Perso</button>
        <button onClick={() => editor.create('conges', selected)}>🌴</button>
      </div>
      {on(selected).length ? (
        <ul className="list">{on(selected).map((it) => <ItemRow key={it.id} item={it} check={taskCheck(it.id)} onClick={editor.editable(it.id) ? () => editor.open(it.id) : undefined} />)}</ul>
      ) : (
        <Empty>Rien ce jour‑là.</Empty>
      )}
    </>
  )
}
