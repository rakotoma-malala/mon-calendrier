import { useMemo } from 'react'
import { useStore } from './store'
import { buildAgenda } from './agenda'
import { addDays, dayKey, today } from './dates'
import { defaultWork, workItems } from './work'

/** L'agenda de l'app : perso, tâches, travail (journée type, réunions), sports et budget (12 mois) */
export function useAgenda() {
  const { data, sports } = useStore()
  return useMemo(() => {
    const now = new Date()
    const until = dayKey(new Date(now.getFullYear() + 1, now.getMonth() + 1, 0))
    const from = dayKey(addDays(now, -400))
    return buildAgenda({
      events: data.events, sports, tasks: data.tasks,
      extra: workItems(data.work ?? defaultWork, from, until),
      budget: { transactions: data.transactions ?? [], recurrings: data.recurrings ?? [], today: today(), until },
    })
  }, [data.events, data.tasks, data.work, data.transactions, data.recurrings, sports])
}
