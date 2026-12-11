// Vue « Fil » : un seul flux chronologique dense, tout au même niveau.
import { useStore } from '../../store'
import { agendaItems } from '../../agenda'
import { sectionById } from '../../sections'
import { today } from '../../dates'
import { at, dayName, inWeek, isPast, sameDay, time } from './shared'

export default function Fil() {
  const { data, sports } = useStore()
  const items = inWeek(agendaItems(data.events, sports))
  const tasks = data.tasks.filter((t) => t.date === today())
  const done = tasks.filter((t) => t.done).length
  const days: Date[] = []
  for (const it of items) if (!days.some((d) => sameDay(d, at(it)))) days.push(at(it))

  return (
    <div className="fil">
      <div className="fil-row fil-work">
        <span className="fil-time">💼</span>
        <span className="fil-body">
          <span>Travail · {done}/{tasks.length} tâches</span>
          <span className="fil-detail">{tasks.find((t) => !t.done)?.text ?? (tasks.length ? 'Tout est fait ✓' : 'Rien de noté aujourd’hui')}</span>
        </span>
      </div>
      {!items.length && <p className="empty">Rien de prévu cette semaine.</p>}
      {days.map((d) => (
        <section key={d.toDateString()}>
          <h2 className="fil-day">{sameDay(d, new Date()) ? 'Aujourd’hui' : dayName(d)}</h2>
          {items.filter((it) => sameDay(at(it), d)).map((it) => {
            const s = sectionById(it.section)
            return (
              <div key={it.id} className={`fil-row${isPast(at(it)) ? ' past' : ''}`}>
                <span className="fil-time">{time(at(it))}</span>
                <span className="fil-dot" style={{ background: s.color }} />
                <span className="fil-body">
                  <span>{it.title}</span>
                  {it.detail && <span className="fil-detail">{s.emoji} {it.detail}</span>}
                </span>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}
