import type { AppData } from './types'

const LISTS = ['events', 'tasks', 'medias', 'games', 'perfumes', 'legos', 'transactions', 'recurrings', 'wears', 'places', 'chores', 'papers', 'gifts', 'debts', 'shopping'] as const

/**
 * Annulation d'une suppression : remet seulement ce que le changement `before` → `after` a retiré ou
 * modifié, sans toucher à ce qui a été fait depuis.
 */
export function undoOf(before: AppData, after: AppData): (d: AppData) => AppData {
  const lost = LISTS.flatMap((key) => {
    if (before[key] === after[key]) return []
    const now = new Map((after[key] as { id: string }[]).map((x) => [x.id, x]))
    return (before[key] as { id: string }[]).flatMap((item, at) => (now.get(item.id) === item ? [] : [{ key, item, at }]))
  })
  const meetings = before.work.meetings.flatMap((item, at) => (after.work.meetings.some((m) => m.id === item.id) ? [] : [{ item, at }]))
  const put = <T extends { id: string }>(list: T[], item: T, at: number) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list.slice(0, at), item, ...list.slice(at)]
  return (d) => {
    const out = { ...d }
    for (const { key, item, at } of lost) Object.assign(out, { [key]: put(out[key] as { id: string }[], item, at) })
    if (meetings.length) out.work = { ...out.work, meetings: meetings.reduce((l, m) => put(l, m.item, m.at), out.work.meetings) }
    return out
  }
}
