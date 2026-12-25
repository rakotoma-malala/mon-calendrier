import { useStore } from './store'
import { buildAgenda, type Agenda } from './agenda'
import { addDays, dayKey, keyToDate } from './dates'
import { workItems } from './work'
import { expandRepeats } from './repeat'
import { paperItems } from './pense'
import { useToday } from './clock'

// Plusieurs écrans lisent l'agenda en même temps (page, partage) : un seul calcul pour les mêmes données
let last: { deps: unknown[]; agenda: Agenda } | undefined

/** L'agenda de l'app : perso, tâches, travail (journée type, réunions), sports et budget (12 mois) */
export function useAgenda() {
  const { data, sports } = useStore()
  const day = useToday()
  const deps = [day, data.events, data.tasks, data.work, data.transactions, data.recurrings, data.papers, data.tickets, sports]
  if (last && deps.every((d, i) => d === last!.deps[i])) return last.agenda
  const now = keyToDate(day)
  const until = dayKey(new Date(now.getFullYear() + 1, now.getMonth() + 1, 0))
  const from = dayKey(addDays(now, -400))
  const agenda = buildAgenda({
    events: expandRepeats(data.events, from, until), sports, tasks: data.tasks,
    extra: [...workItems(data.work, from, until), ...paperItems(data.papers)],
    tickets: data.tickets,
    budget: { transactions: data.transactions, recurrings: data.recurrings, today: day, until },
  })
  last = { deps, agenda }
  return agenda
}
