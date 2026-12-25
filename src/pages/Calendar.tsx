import { QuickAdd } from '../QuickAdd'
import { useState } from 'react'
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { SECTIONS, sectionById, shownSections } from '../sections'
import { dayKey, dayLabel, keyToDate, monthLabel, mondayOf, addDays, today } from '../dates'
import { Icon } from '../icons'
import { Empty, Header, ItemRow } from '../components'
import type { SectionId } from '../types'
import { useItemEditor } from '../ItemEditor'
import { RequestsBanner } from '../RequestsBanner'
import { useTasks } from '../tasks'

export default function Calendar() {
  const { data } = useStore()
  const agenda = useAgenda()
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(today())
  const editor = useItemEditor()
  const tasks = useTasks()
  const [filter, setFilter] = useState<SectionId | 'all' | 'vie'>('vie')

  const on = (k: string) => agenda.day(k).all.filter((i) => filter === 'all' || i.section === filter || (filter === 'vie' && (i.section === 'sorties' || i.section === 'travail')))
  const start = mondayOf(month), visible = shownSections(data.layout)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  /** Choisir un jour (d'un mois voisin : on y va) */
  const choose = (k: string) => {
    const d = keyToDate(k)
    setSelected(k)
    if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
  }
  const away = selected !== today() || dayKey(month).slice(0, 7) !== today().slice(0, 7)
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  const shown = on(selected)

  return (
    <>
      <Header title={monthLabel(month)} action={<>
        <button className="round" aria-label="Mois précédent" onClick={() => shift(-1)}><Icon name="left" /></button>
        <button className="round" aria-label="Mois suivant" onClick={() => shift(1)}><Icon name="right" /></button>
      </>} />
      <RequestsBanner />
      <div className="row">
        <select className="filter" aria-label="Filtrer" value={filter} onChange={(e) => setFilter(e.target.value as SectionId | 'all' | 'vie')}>
          <option value="all">Toutes les sections</option>
          <option value="vie">🙋💼 Perso + Travail</option>
          {SECTIONS.filter((s) => s.id === filter || visible.includes(s)).map((s) => (
            <option key={s.id} value={s.id}>{s.emoji} {s.label}</option>
          ))}
        </select>
        <button className="round" aria-label="Mon lien de partage" onClick={() => editor.create('partage')}><Icon name="link" size={20} /></button>
      </div>
      <div className="card grid">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="dow">{d}</span>)}
        {cells.map((d) => {
          const k = dayKey(d)
          const off = agenda.day(k).allDay.some((i) => i.kind === 'presence') // férié, congé, RTT
          const dots = [...new Set(on(k).filter((i) => i.kind !== 'presence').map((i) => i.section))]
          return (
            <button
              key={k}
              className={`cell${d.getMonth() !== month.getMonth() ? ' out' : ''}${off ? ' off' : ''}${k === selected ? ' sel' : ''}${k === today() ? ' now' : ''}`}
              aria-label={dayLabel(d)}
              aria-pressed={k === selected}
              onClick={() => choose(k)}
            >
              <b>{d.getDate()}</b>
              <span className="dots">{dots.map((s) => <i key={s} style={{ background: sectionById(s).color }} />)}</span>
            </button>
          )
        })}
      </div>
      <div className="day-head"><h2 className="day">{dayLabel(keyToDate(selected))}</h2>{away && <button className="link" onClick={() => choose(today())}>Aujourd’hui</button>}</div>
      <QuickAdd where="calendar" date={selected} />
      {shown.length ? (
        <ul className="list">{shown.map((it) => <ItemRow key={it.id} item={it} check={it.kind === 'tache' ? { done: !!it.done, toggle: () => tasks.toggle(it.id) } : undefined} onClick={editor.tap(it)} />)}</ul>
      ) : (
        <Empty>Rien ce jour‑là.</Empty>
      )}
    </>
  )
}
