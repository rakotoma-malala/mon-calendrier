// ---------------------------------------------------------------------------
// Mise en page d'une journée (vue Journée) : heure → position, plages de fond
// (présence au travail) et blocs empilés quand ils sont trop rapprochés.
// ---------------------------------------------------------------------------

export interface LayoutOpts { start: number; end: number; hour: number; block: number; gap?: number }
export const JOURNEE: LayoutOpts = { start: 8, end: 24, hour: 56, block: 48, gap: 4 }

interface Timed { start: Date; end?: Date }
const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60

export function layoutDay<T extends Timed>(presence: T[], events: T[], o: LayoutOpts = JOURNEE) {
  const y = (h: number) => (Math.min(Math.max(h, o.start), o.end) - o.start) * o.hour
  const bands = presence.map((item) => {
    const a = hourOf(item.start)
    // Fin à minuit ou un autre jour → bas de la frise
    const b = !item.end ? a + 1 : item.end.getDate() !== item.start.getDate() || hourOf(item.end) === 0 ? o.end : hourOf(item.end)
    const top = y(a)
    return { item, top, height: Math.max(o.hour / 2, y(b) - top) }
  })
  let bottom = -Infinity
  const blocks = [...events].sort((p, q) => p.start.getTime() - q.start.getTime()).map((item) => {
    const top = Math.max(y(hourOf(item.start)), bottom + (o.gap ?? 4))
    bottom = top + o.block
    return { item, top }
  })
  return { bands, blocks, height: (o.end - o.start) * o.hour }
}
