import { describe, expect, it } from 'vitest'
import { newTask, tasksOps } from './tasks'

describe('tâches', () => {
  const f = (date: string) => ({ date, text: 'Rapport' })
  it('une tâche du jour ou passée est faite, une future est à faire', () => {
    // « + » puis « Tâche », et la phrase : à faire. Carnet de la page Travail : déjà fait.
    expect(newTask(f('2026-12-15'), '2026-12-15').done).toBe(false)
    expect(newTask(f('2026-12-15'), '2026-12-15', { log: true }).done).toBe(true)
    expect(newTask(f('2026-12-16'), '2026-12-15', { log: true }).done).toBe(false)
    expect(newTask(f('2026-12-10'), '2026-12-15').done).toBe(true)
    expect(newTask(f('2026-12-16'), '2026-12-15').done).toBe(false)
  })
  it('modifier garde l’état coché ; cocher et supprimer ne touchent que la tâche visée', () => {
    const a = newTask(f('2026-12-16'), '2026-12-15', { id: 'a' })
    const b = newTask(f('2026-12-16'), '2026-12-15', { id: 'b' })
    const toggled = tasksOps.toggle([a, b], 'a')
    expect(toggled.map((t) => t.done)).toEqual([true, false])
    expect(tasksOps.edit(toggled, 'a', { ...f('2026-12-20'), start: '10:00' })[0]).toMatchObject({ done: true, date: '2026-12-20', start: '10:00' })
    expect(tasksOps.remove(toggled, 'a').map((t) => t.id)).toEqual(['b'])
  })
})
