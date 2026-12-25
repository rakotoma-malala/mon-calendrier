// Ce que l'app sait de la journée pour proposer un parfum ou une tenue : bureau, sortie du soir, météo.
import { today } from '../dates'
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { useWeather } from '../useWeather'
import { statusOf } from '../work'
import { findEvent } from '../repeat'
import type { DayPlan } from './suggest'

export function useDayPlan(): DayPlan & { rain?: boolean } {
  const { data } = useStore()
  const agenda = useAgenda()
  const day = today()
  const w = useWeather().weather?.days.find((x) => x.day === day)
  const out = agenda.day(day).events.find((i) => (i.kind === 'perso' || i.kind === 'billet') && new Date(i.start).getHours() >= 17 && !agenda.isOver(i))
  return { office: statusOf(data.work, day) === 'bureau', evening: out?.title, date: !!out && !!findEvent(data.events, out.id)?.event.rdv, temp: w?.max, rain: !!w && w.rain >= 50 }
}
