// Le fil de l'accueil : aujourd'hui, ce qu'il y a à voir (`children`), le prochain jour rempli, et le reste de la semaine au toucher.
import { useState, type ReactNode } from 'react'
import { useAgenda } from '../../useAgenda'
import { addDays, dayKey, keyToDate } from '../../dates'
import type { AgendaDay } from '../../agenda'
import { dayName } from './shared'
import { CineGroup } from './CineGroup'
import { Row } from './Row'
import { TTToggle } from './TTToggle'
import { useMinute, useToday } from '../../clock'

export default function Fil({ children }: { children?: ReactNode }) {
  const agenda = useAgenda(), today = useToday()
  const [week, setWeek] = useState(false)
  useMinute()
  const rows = (d: AgendaDay) => d.all.length > d.presence.length && (
    <div className="group-card">
      {d.allDay.map((it) => <Row key={it.id} item={it} day past={agenda.isOver(it)} />)}
      {d.events.map((it) => <Row key={it.id} item={it} past={agenda.isOver(it)} />)}
      <CineGroup items={d.cinema} render={(it) => <Row key={it.id} item={it} />} />
    </div>
  )
  const tomorrow = dayKey(addDays(keyToDate(today), 1))
  // Un jour de travail sans rien d'autre n'apprend rien : il n'apparaît pas
  const next = agenda.days(tomorrow, 6).filter(({ day }) => day.all.length > day.presence.length)
  return (
    <div className="fil">
      <section>
        <div className="fil-head"><h2><span className="fil-date">Aujourd’hui</span></h2><TTToggle dayKey={today} /></div>
        {rows(agenda.day(today)) || <p className="fil-none">Rien de prévu.</p>}
      </section>
      {children}
      {next.slice(0, week ? undefined : 1).map(({ key, day }) => (
        <section key={key}>
          <div className="fil-head"><h2><span className="fil-date">{key === tomorrow ? 'Demain' : dayName(keyToDate(key))}</span></h2>{day.presence.map((p) => <span key={p.id} className="fil-presence">{p.title}</span>)}</div>
          {rows(day)}
        </section>
      ))}
      {next.length > 1 && !week && <button type="button" className="fil-week" onClick={() => setWeek(true)}>Voir la suite de la semaine</button>}
    </div>
  )
}
