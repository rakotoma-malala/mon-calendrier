// Le fil de l'accueil : ce qui reste aujourd'hui (le fait et le passé sont repliés, `src/todayList.ts`), ce qu'il y a à voir (`children`), le prochain jour rempli, et le reste de la semaine au toucher.
import { useState, type ReactNode } from 'react'
import { useAgenda } from '../../useAgenda'
import { addDays, dayKey, keyToDate } from '../../dates'
import type { AgendaDay, AgendaItem } from '../../agenda'
import { dayName } from './shared'
import { CineGroup } from './CineGroup'
import { Row } from './Row'
import { Icon } from '../../icons'
import { TTToggle } from './TTToggle'
import { useMinute, useReturn, useToday } from '../../clock'
import { behindLabel, firstLate, isLate, isSaid, overdue, splitToday } from '../../todayList'
import { shownTitle } from '../../sections'
import { useStore } from '../../store'
import { SportsDown } from '../../SportsDown'

/** `said` : lignes déjà dites par une grande carte au-dessus */
export default function Fil({ said, children }: { said: string[]; children?: ReactNode }) {
  const agenda = useAgenda(), today = useToday()
  const [week, setWeek] = useState(false)
  const [open, setOpen] = useState(false)
  const [allLate, setAllLate] = useState(false)
  const { data } = useStore()
  useMinute()
  const now = new Date(), it = agenda.day(today), all = [...it.allDay, ...it.events], ticked = data.tasks.filter((t) => t.done).map((t) => t.id)
  const [settled, setSettled] = useState<ReadonlySet<string>>(() => new Set(ticked))
  useReturn(() => { setSettled(new Set(ticked)); setOpen(false) })
  const { left, behind } = splitToday(all, now, { said, settled })
  // Pas faites les jours d'avant : elles restent là jusqu'à ce qu'on les coche, les change de jour ou les supprime
  const old = overdue(data.tasks, today, settled), shown = allLate ? old : firstLate(old)
  const late = shown.flatMap((t) => { const d = agenda.day(t.date); return [...d.allDay, ...d.events].filter((i) => i.id === t.id) })
  const seen = (d: AgendaDay) => [...d.allDay, ...d.events].filter((i) => !isSaid(i, said))
  const line = (d: AgendaDay) => (i: AgendaItem) => <Row key={i.id} item={i} day={d.allDay.includes(i)} late={isLate(i, now)} />
  const rows = (d: AgendaDay, list: AgendaItem[]) => list.length + d.cinema.length > 0 && (
    <div className="group-card">
      {list.map(line(d))}
      <CineGroup items={d.cinema} render={(it) => <Row key={it.id} item={it} />} />
    </div>
  )
  const tomorrow = dayKey(addDays(keyToDate(today), 1))
  // Un jour de travail sans rien d'autre n'apprend rien : il n'apparaît pas
  const next = agenda.days(tomorrow, 6).filter(({ day }) => seen(day).length + day.cinema.length > 0)
  return (
    <div className="fil">
      <section>
        <div className="fil-head"><h2><span className="fil-date">Aujourd’hui</span></h2><TTToggle dayKey={today} /></div>
        {late.length > 0 && <div className="group-card">{late.map((i) => <Row key={i.id} item={i} past late={!i.done} />)}</div>}
        {old.length > shown.length && <button type="button" className="fil-behind" onClick={() => setAllLate(true)}>+ {old.length - shown.length} en retard <Icon name="right" size={16} /></button>}
        {rows(it, left) || <p className="fil-none">{all.length || late.length ? 'Rien d’autre aujourd’hui.' : 'Rien de prévu.'}</p>}
        {behind.length > 0 && <button type="button" className="fil-behind" aria-expanded={open} onClick={() => setOpen(!open)}>{behindLabel(behind)} <Icon name="right" size={16} /></button>}
        {open && behind.length > 0 && <div className="group-card">{behind.map(line(it))}</div>}
        <SportsDown />
      </section>
      {children}
      {next.slice(0, week ? undefined : 1).map(({ key, day }) => (
        <section key={key}>
          <div className="fil-head"><h2><span className="fil-date">{key === tomorrow ? 'Demain' : dayName(keyToDate(key))}</span></h2>{day.presence.map((p) => <span key={p.id} className="fil-presence">{shownTitle(p)}</span>)}</div>
          {rows(day, seen(day))}
        </section>
      ))}
      {next.length > 1 && !week && <button type="button" className="fil-week" onClick={() => setWeek(true)}>Voir la suite de la semaine</button>}
    </div>
  )
}
