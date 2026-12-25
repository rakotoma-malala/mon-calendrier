// ---------------------------------------------------------------------------
// Mise en page d'une journée (vue Journée) : heure → position, plages de fond
// (présence au travail) et blocs empilés quand ils sont trop rapprochés.
// ---------------------------------------------------------------------------

export interface LayoutOpts { start: number; end: number; hour: number; block: number; gap?: number }
export const JOURNEE: LayoutOpts = { start: 0, end: 24, hour: 56, block: 48, gap: 4 }

interface Timed { start: Date; end?: Date }
const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60

/** Première heure affichée : la nuit vide est repliée, mais un GP à 5 h (ou `now`, s'il est plus tôt) reste visible */
export const firstHour = (items: Timed[], now?: Date) => Math.min(7, ...items.map((i) => i.start.getHours()), ...(now ? [now.getHours()] : []))

export function layoutDay<T extends Timed>(presence: T[], events: T[], o: LayoutOpts = JOURNEE) {
  const y = (h: number) => (Math.min(Math.max(h, o.start), o.end) - o.start) * o.hour
  const bands = presence.map((item) => {
    const a = hourOf(item.start)
    // Fin à minuit ou un autre jour → bas de la frise
    const b = !item.end ? a + 1 : item.end.getDate() !== item.start.getDate() || hourOf(item.end) === 0 ? o.end : hourOf(item.end)
    const top = y(a)
    return { item, top, height: Math.max(o.hour / 2, y(b) - top) }
  })
  // Chaque élément occupe sa vraie durée (au moins `block` pour rester lisible) ;
  // ceux qui se chevauchent se partagent la largeur, en colonnes.
  const endHour = (item: T) => (!item.end ? undefined : item.end.getDate() !== item.start.getDate() || hourOf(item.end) === 0 ? o.end : hourOf(item.end))
  const placed = [...events].sort((p, q) => p.start.getTime() - q.start.getTime()).map((item) => {
    const top = y(hourOf(item.start))
    const e = endHour(item)
    const height = Math.max(o.block, e === undefined ? 0 : y(e) - top)
    return { item, top, height, col: 0, cols: 1 }
  })
  let group: typeof placed = [], groupEnd = -Infinity
  const close = () => { const n = Math.max(0, ...group.map((g) => g.col)) + 1; group.forEach((g) => { g.cols = n }) }
  for (const p of placed) {
    if (p.top >= groupEnd) { close(); group = []; groupEnd = -Infinity }
    const busy = new Set(group.filter((g) => g.top + g.height > p.top).map((g) => g.col))
    while (busy.has(p.col)) p.col++
    group.push(p)
    groupEnd = Math.max(groupEnd, p.top + p.height)
  }
  close()
  const blocks = placed
  return { bands, blocks, height: (o.end - o.start) * o.hour }
}
