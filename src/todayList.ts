// ---------------------------------------------------------------------------
// Aujourd'hui, sur l'accueil : ce qui reste, et ce qui est derrière (replié). Pur, testé dans `src/home.test.ts`.
// Une tâche pas faite n'est jamais « derrière » : l'heure passée, elle est en retard et se montre.
// ---------------------------------------------------------------------------
import type { AgendaItem } from './agenda'
import type { WorkTask } from './types'

const MIN = 60e3
/** Sans heure de fin (match, dîner), encore en cours pendant deux heures */
const USUAL = 120 * MIN
/** Une tâche sans fin n'est pas en retard dès la première minute */
const LATE = 60 * MIN

const overAt = (i: AgendaItem, usual: number) => (i.end ? new Date(i.end).getTime() : new Date(i.start).getTime() + usual)
export const isLate = (i: AgendaItem, now: Date) => i.kind === 'tache' && !i.done && !i.allDay && overAt(i, LATE) < now.getTime()

/**
 * `said` : ce qu'une grande carte dit déjà juste au-dessus (une tâche reste dans la liste, pour sa case à cocher) ;
 * `settled` : tâches déjà cochées à l'ouverture. Cochée à l'instant, une tâche reste en place : une erreur se rattrape.
 */
export function splitToday(items: AgendaItem[], now: Date, { said = [], settled }: { said?: string[]; settled?: ReadonlySet<string> } = {}): { left: AgendaItem[]; behind: AgendaItem[] } {
  const left: AgendaItem[] = [], behind: AgendaItem[] = []
  for (const i of items) {
    const over = i.kind === 'tache' ? !!i.done && (!settled || settled.has(i.id)) : !i.allDay && overAt(i, USUAL) < now.getTime()
    if (over) behind.push(i)
    else if (!isSaid(i, said)) left.push(i)
  }
  return { left, behind }
}
export const isSaid = (i: AgendaItem, said: string[]) => i.kind !== 'tache' && said.includes(i.id)

/** Tâches des jours d'avant, pas faites : la plus récente d'abord. `settled` : cochées avant l'ouverture, donc réglées. */
export const overdue = (tasks: WorkTask[], today: string, settled: ReadonlySet<string> = new Set()): WorkTask[] =>
  tasks.filter((t) => t.date < today && (!t.done || !settled.has(t.id))).sort((a, b) => b.date.localeCompare(a.date))
/** Au plus trois à l'écran ; au-delà, deux et le reste au toucher */
export const firstLate = <T>(l: T[]): T[] => (l.length > 3 ? l.slice(0, 2) : l)

/** « 1 chose faite », « 3 choses passées » */
export const behindLabel = (behind: AgendaItem[]) => {
  const s = behind.length > 1 ? 's' : ''
  return `${behind.length} chose${s} ${behind.every((i) => i.kind === 'tache') ? 'faite' : 'passée'}${s}`
}
