// Vue « Fil » : un seul flux chronologique dense, tout au même niveau.
import { useStore } from '../../store'
import { TaskTitle } from '../../TaskTitle'
import { useAgenda } from '../../useAgenda'
import { sectionById } from '../../sections'
import { keyToDate, today } from '../../dates'
import type { AgendaItem } from '../../agenda'
import { at, dayName, time } from './shared'
import { CineGroup, isCinema } from './CineGroup'
import { TTToggle } from './TTToggle'

export default function Fil() {
  const { data } = useStore()
  const agenda = useAgenda()
  const days = agenda.days(today(), 7)
  const tasks = data.tasks.filter((t) => t.date === today())
  const done = tasks.filter((t) => t.done).length
  const row = (it: AgendaItem, label: string) => {
    const s = sectionById(it.section)
    return (
      <div key={it.id} className={`fil-row${agenda.isOver(it) ? ' past' : ''}`}>
        <span className="fil-time">{label}</span>
        <span className="fil-dot" style={{ background: s.color }} />
        <span className="fil-body">
          <span><TaskTitle id={it.id} title={it.title} /></span>
          {it.detail && <span className="fil-detail">{s.emoji} {it.detail}</span>}
        </span>
      </div>
    )
  }

  return (
    <div className="fil">
      <div className="fil-row fil-work">
        <span className="fil-time">💼</span>
        <span className="fil-body">
          <span>Travail · {done}/{tasks.length} tâches</span>
          <span className="fil-detail">{tasks.find((t) => !t.done)?.text ?? (tasks.length ? 'Tout est fait ✓' : 'Rien de noté aujourd’hui')}</span>
        </span>
      </div>
      <TTToggle dayKey={today()} />
      {!days.length && <p className="empty">Rien de prévu cette semaine.</p>}
      {days.map(({ key, day }) => (
        <section key={key}>
          <h2 className="fil-day">{key === today() ? 'Aujourd’hui' : dayName(keyToDate(key))}</h2>
          {day.allDay.filter((it) => !isCinema(it)).map((it) => row(it, it.section === 'budget' ? '€' : 'Jour'))}
          {day.timed.filter((it) => !isCinema(it)).map((it) => row(it, time(at(it))))}
          <CineGroup items={day.all.filter(isCinema)} render={(it) => row(it, it.allDay ? 'Jour' : time(at(it)))} />
        </section>
      ))}
    </div>
  )
}
