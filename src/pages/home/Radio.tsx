// L'ingénieur radio, sous la date : une phrase d'après la journée ; toucher en donne une autre.
import { useState } from 'react'
import { useStore } from '../../store'
import { useAgenda } from '../../useAgenda'
import { useMinute } from '../../clock'
import { addDays, dayKey, keyToDate } from '../../dates'
import { bareTitle } from '../../components'
import { holidayOf, statusOf } from '../../work'
import { tally } from '../../tasks'
import { findEvent } from '../../repeat'
import { radioLine } from '../../radio'
import { useWeather } from '../../useWeather'
import { rainToday } from '../../weather'
import { nb } from '../../fun'
import type { SpecialDay } from '../../special'
import type { AgendaDay } from '../../agenda'
import { at, time } from './shared'

export function Radio({ day, special }: { day: string; special: SpecialDay | null }) {
  const { data } = useStore()
  const agenda = useAgenda()
  useMinute()
  const [taps, setTaps] = useState(0)
  const mine = (d: AgendaDay) => d.events.filter((i) => i.section === 'sorties' || i.section === 'travail')
  const today = agenda.day(day), all = mine(today), now = new Date()
  const left = all.filter((i) => at(i) >= now && !data.tasks.find((t) => t.id === i.id)?.done)
  const { todo, total } = tally(data.tasks, day)
  const status = statusOf(data.work, day)
  const { weather: w } = useWeather()
  const text = radioLine({
    day, hour: now.getHours(), total: all.length, left: left.map((i) => ({ title: bareTitle(i.title), time: time(at(i)) })),
    tasks: { todo, done: total - todo }, special,
    work: status === 'bureau' || status === 'tt' ? status : status || holidayOf(day) ? 'conge' : 'repos',
    birthdays: today.allDay.filter((i) => findEvent(data.events, i.id)?.event.repeat === 'an').map((i) => i.title),
    tomorrow: mine(agenda.day(dayKey(addDays(keyToDate(day), 1)))).length,
    weather: w && { rain: rainToday(w, day, now.getHours()), max: w.days.find((d) => d.day === day)?.max },
  }, taps)
  return <button type="button" className="radio" onClick={() => setTaps(taps + 1)}><span aria-hidden="true">📻</span><q>{nb(text).replace(/'/g, '’')}</q></button>
}
