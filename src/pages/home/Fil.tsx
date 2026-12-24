// Vue « Fil » : le prochain événement, le travail du jour, puis un flux chronologique jour par jour.
import { useStore } from '../../store'
import { TaskTitle } from '../../TaskTitle'
import { useAgenda } from '../../useAgenda'
import { sectionById } from '../../sections'
import { keyToDate, today } from '../../dates'
import type { AgendaItem } from '../../agenda'
import { Ring } from '../../components'
import { at, dayName, time } from './shared'
import { CineGroup } from './CineGroup'
import { TTToggle } from './TTToggle'
import { NextUp } from './NextUp'
import { useMinute } from '../../clock'

export default function Fil() {
  const { data } = useStore()
  const agenda = useAgenda()
  useMinute()
  const days = agenda.days(today(), 7)
  const tasks = data.tasks.filter((t) => t.date === today())
  const done = tasks.filter((t) => t.done).length
  const row = (it: AgendaItem, label: string) => (
    <div key={it.id} className={`fil-row${agenda.isOver(it) ? ' past' : ''}`} style={{ '--c': sectionById(it.section).color } as React.CSSProperties}>
      <span className="fil-time">{label}</span>
      <span className="fil-body">
        <span className="fil-title"><TaskTitle id={it.id} title={it.title} /></span>
        {it.detail && <span className="fil-detail">{it.detail}</span>}
      </span>
    </div>
  )

  return (
    <div className="fil">
      <NextUp />
      <section className="card fil-work">
        <div className="fil-work-top">
          <Ring done={done} total={tasks.length} />
          <span className="fil-body">
            <strong>{tasks.length ? (done === tasks.length ? 'Tout est fait' : `${tasks.length - done} tâche${tasks.length - done > 1 ? 's' : ''} à faire`) : 'Travail'}</strong>
            <span className="fil-detail">{tasks.find((t) => !t.done)?.text ?? (tasks.length ? 'Bien joué, drapeau à damier.' : 'Aucune tâche aujourd’hui')}</span>
          </span>
        </div>
        <TTToggle dayKey={today()} />
      </section>
      {!days.length && <p className="empty">Rien de prévu cette semaine.</p>}
      {days.map(({ key, day }) => (
        <section key={key}>
          <h2 className="fil-day">
            <span className="fil-date">{key === today() ? 'Aujourd’hui' : dayName(keyToDate(key))}</span>
            {day.presence.map((p) => <span key={p.id} className="fil-presence">{p.title}{p.end ? ` · ${time(at(p))}–${time(new Date(p.end))}` : ''}</span>)}
          </h2>
          {day.all.length > day.presence.length && (
            <div className="group-card">
              {day.allDay.map((it) => row(it, it.section === 'budget' ? '€' : 'Jour'))}
              {day.events.map((it) => row(it, time(at(it))))}
              <CineGroup items={day.cinema} render={(it) => row(it, it.allDay ? 'Jour' : time(at(it)))} />
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
