import { uid, useStore } from './store'
import type { WorkTask } from './types'

// ---------------------------------------------------------------------------
// Tâches Travail : seul endroit qui modifie `data.tasks` et porte leurs règles.
// ---------------------------------------------------------------------------

export type TaskFields = Pick<WorkTask, 'date' | 'text' | 'note' | 'start' | 'end'>

/** Nouvelle tâche : déjà faite si elle est datée d'aujourd'hui ou d'avant, sinon à faire */
export function newTask(f: TaskFields, todayKey: string, id: string = uid()): WorkTask {
  return { id, done: f.date <= todayKey, ...f }
}

export const tasksOps = {
  add: (tasks: WorkTask[], f: TaskFields, todayKey: string) => [...tasks, newTask(f, todayKey)],
  edit: (tasks: WorkTask[], id: string, f: TaskFields) => tasks.map((t) => (t.id === id ? { ...t, ...f } : t)),
  toggle: (tasks: WorkTask[], id: string) => tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
  remove: (tasks: WorkTask[], id: string) => tasks.filter((t) => t.id !== id),
}

/** Tâches d'un jour : combien, et combien restent */
export interface Tally { day: string; total: number; todo: number }
export const tally = (tasks: WorkTask[], day: string): Tally => {
  const l = tasks.filter((t) => t.date === day)
  return { day, total: l.length, todo: l.filter((t) => !t.done).length }
}
/** Dernière tâche du jour cochée (pas supprimée, pas ajoutée déjà faite, pas un changement de jour) */
export const finishLine = (a: Tally, b: Tally) => a.day === b.day && a.total === b.total && a.todo > 0 && b.todo === 0

export function useTasks() {
  const { data, update } = useStore()
  const set = (fn: (t: WorkTask[]) => WorkTask[], undoLabel?: string) => update((d) => ({ ...d, tasks: fn(d.tasks) }), undoLabel)
  return {
    tasks: data.tasks,
    byId: (id: string) => data.tasks.find((t) => t.id === id),
    add: (f: TaskFields, todayKey: string) => set((t) => tasksOps.add(t, f, todayKey)),
    edit: (id: string, f: TaskFields) => set((t) => tasksOps.edit(t, id, f)),
    toggle: (id: string) => set((t) => tasksOps.toggle(t, id)),
    remove: (id: string) => set((t) => tasksOps.remove(t, id), 'Tâche supprimée'),
  }
}
