import type { AppData } from './types'
import { withStatus } from './work'

const LISTS = ['events', 'tasks', 'medias', 'games', 'perfumes', 'legos', 'transactions', 'recurrings', 'wears', 'places', 'chores', 'papers', 'gifts', 'debts', 'shopping', 'wishes', 'trips', 'dishes', 'predictions', 'tickets', 'polls'] as const

/**
 * Annulation : remet ce que le changement `before` → `after` a retiré ou modifié et enlève ce qu'il a ajouté
 * (remboursement inscrit au budget, congés posés), sans toucher à ce qui a été fait depuis.
 */
export function undoOf(before: AppData, after: AppData): (d: AppData) => AppData {
  const lost = LISTS.flatMap((key) => {
    if (before[key] === after[key]) return []
    const now = new Map((after[key] as { id: string }[]).map((x) => [x.id, x]))
    return (before[key] as { id: string }[]).flatMap((item, at) => (now.get(item.id) === item ? [] : [{ key, item, at }]))
  })
  const added = LISTS.flatMap((key) => {
    const old = new Set((before[key] as { id: string }[]).map((x) => x.id))
    const ids = before[key] === after[key] ? [] : (after[key] as { id: string }[]).filter((x) => !old.has(x.id)).map((x) => x.id)
    return ids.length ? [{ key, ids }] : []
  })
  const meetings = before.work.meetings.flatMap((item, at) => (after.work.meetings.some((m) => m.id === item.id) ? [] : [{ item, at }]))
  /** Jours dont le statut a changé (congés posés d'un pont) */
  const days = [...new Set([...Object.keys(before.work.days), ...Object.keys(after.work.days)])].filter((k) => before.work.days[k] !== after.work.days[k])
  const meals = [...new Set([...Object.keys(before.menu), ...Object.keys(after.menu)])].filter((k) => before.menu[k] !== after.menu[k])
  const put = <T extends { id: string }>(list: T[], item: T, at: number) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list.slice(0, at), item, ...list.slice(at)]
  return (d) => {
    const out = { ...d }
    for (const { key, ids } of added) Object.assign(out, { [key]: (out[key] as { id: string }[]).filter((x) => !ids.includes(x.id)) })
    for (const { key, item, at } of lost) Object.assign(out, { [key]: put(out[key] as { id: string }[], item, at) })
    if (meetings.length) out.work = { ...out.work, meetings: meetings.reduce((l, m) => put(l, m.item, m.at), out.work.meetings) }
    if (days.length) out.work = withStatus(out.work, Object.fromEntries(days.map((k) => [k, before.work.days[k] ?? 'bureau'])))
    if (meals.length) out.menu = Object.fromEntries([...Object.entries(out.menu).filter(([k]) => !meals.includes(k)), ...meals.flatMap((k) => (before.menu[k] ? [[k, before.menu[k]]] : []))])
    if (before.challenge !== after.challenge) out.challenge = before.challenge
    return out
  }
}
