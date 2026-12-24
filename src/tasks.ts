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
