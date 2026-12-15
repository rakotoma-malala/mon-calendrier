import { useMemo } from 'react'
import { useStore } from './store'
import { buildAgenda } from './agenda'
import { dayKey, today } from './dates'

/** L'agenda de l'app : événements perso, sports et budget (12 mois d'échéances à venir) */
export function useAgenda() {
  const { data, sports } = useStore()
  return useMemo(() => {
    const now = new Date()
    const until = dayKey(new Date(now.getFullYear() + 1, now.getMonth() + 1, 0))
    return buildAgenda({
      events: data.events, sports, tasks: data.tasks,
      budget: { transactions: data.transactions ?? [], recurrings: data.recurrings ?? [], today: today(), until },
    })
  }, [data.events, data.tasks, data.transactions, data.recurrings, sports])
}
