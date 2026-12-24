// ---------------------------------------------------------------------------
// Journal de ce qui est porté : un jour → un ou plusieurs parfums (layering), ou « aucun ». Sert aussi
// aux tenues (`wearLog`, plusieurs pièces par jour). Stocké dans `perfumeLog` sous forme de texte : 'aucun', un id, ou des ids joints par '+'
// (les anciens jours à un seul parfum restent valables tels quels). Lu et écrit uniquement ici.
// ---------------------------------------------------------------------------
import { daysBetween } from '../dates'

export type Log = Record<string, string>
export const SEASONS = ['Hiver', 'Printemps', 'Été', 'Automne'] as const
export type Season = (typeof SEASONS)[number]

/** Parfums portés ce jour-là ([] = aucun noté « aucun », undefined = rien noté) */
export function wornOn(log: Log, day: string): string[] | undefined {
  const v = log[day]
  if (v === undefined) return undefined
  return v === 'aucun' ? [] : v.split('+').filter(Boolean)
}

/** Ajoute ou retire un parfum de la journée (layering) */
export function toggleWorn(log: Log, day: string, id: string): Log {
  const cur = wornOn(log, day) ?? []
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
  const { [day]: _, ...rest } = log
  return next.length ? { ...rest, [day]: next.join('+') } : rest
}

export const setNone = (log: Log, day: string): Log => ({ ...log, [day]: 'aucun' })

export function seasonOf(day: string): Season {
  const m = Number(day.slice(5, 7))
  return m === 12 || m <= 2 ? 'Hiver' : m <= 5 ? 'Printemps' : m <= 8 ? 'Été' : 'Automne'
}

/** Nombre de jours où chaque parfum a été porté (un layering compte pour chacun), du plus porté au moins porté */
export function frequency(log: Log, filter: (day: string) => boolean = () => true) {
  const n = new Map<string, number>()
  for (const day of Object.keys(log)) if (filter(day)) for (const id of wornOn(log, day) ?? []) n.set(id, (n.get(id) ?? 0) + 1)
  return [...n].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
}

export const bySeason = (log: Log) => SEASONS.map((s) => ({ season: s, top: frequency(log, (d) => seasonOf(d) === s) }))

/** Dernier jour où ce parfum a été porté ('' si jamais) */
export const lastWorn = (log: Log, id: string) => Object.keys(log).filter((d) => wornOn(log, d)?.includes(id)).sort().pop() ?? ''

/** Combinaisons de layering les plus faites */
export function topLayerings(log: Log) {
  const n = new Map<string, number>()
  for (const day of Object.keys(log)) { const w = wornOn(log, day) ?? []; if (w.length > 1) { const k = [...w].sort().join('+'); n.set(k, (n.get(k) ?? 0) + 1) } }
  return [...n].map(([k, count]) => ({ ids: k.split('+'), count })).sort((a, b) => b.count - a.count)
}

/** Prix par jour porté (seulement ce qui a un prix et a été porté au moins une fois), du moins cher au plus cher */
export function pricePerWear<T extends { id: string; price?: number }>(items: T[], log: Log): { item: T; days: number; each: number }[] {
  const n = new Map(frequency(log).map((x) => [x.id, x.count]))
  return items.filter((x) => x.price && n.has(x.id)).map((item) => ({ item, days: n.get(item.id)!, each: item.price! / n.get(item.id)! })).sort((a, b) => a.each - b.each)
}

/** Ce que tu délaisses : pas porté depuis `min` jours (ou jamais, depuis l'ajout), le plus oublié d'abord */
export function neglected<T extends { id: string; addedAt: string }>(items: T[], log: Log, day: string, min = 30): { item: T; days: number; never: boolean }[] {
  return items.map((item) => { const w = lastWorn(log, item.id); return { item, never: !w, days: daysBetween(w || item.addedAt || day, day) } })
    .filter((x) => x.days >= min).sort((a, b) => b.days - a.days)
}

/** Compliments par parfum : ceux d'un jour comptent pour tous les parfums portés ce jour-là */
export function complimentRank(log: Log, compliments: Record<string, number>): { id: string; count: number }[] {
  const n = new Map<string, number>()
  for (const [day, c] of Object.entries(compliments)) for (const id of wornOn(log, day) ?? []) n.set(id, (n.get(id) ?? 0) + c)
  return [...n].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
}
