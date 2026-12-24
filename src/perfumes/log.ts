// ---------------------------------------------------------------------------
// Journal des parfums portés : un jour → un ou plusieurs parfums (layering), ou « aucun ».
// Stocké dans `perfumeLog` sous forme de texte : 'aucun', un id, ou des ids joints par '+'
// (les anciens jours à un seul parfum restent valables tels quels). Lu et écrit uniquement ici.
// ---------------------------------------------------------------------------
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
