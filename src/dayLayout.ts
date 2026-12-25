// ---------------------------------------------------------------------------
// La Journée en lignes : une ligne par chose prévue, haute comme sa durée, et entre deux le temps libre. Rien ne se superpose :
// ce qui se chevauche se suit, et la ligne du dessus s'arrête où la suivante commence. Règles pures, testées.
// ---------------------------------------------------------------------------
import { dayKey } from './dates'

interface Timed { start: Date; end?: Date }
export interface DayRow<T> {
  item?: T
  /** Sans `item` : ce qui continue derrière (le travail, après une réunion). Ni l'un ni l'autre = temps libre */
  over?: T
  /** Heures de la journée, en décimal : 9,5 = 9 h 30 */
  from: number; to: number
}

const DAY_END = 24
/** Sans heure de fin, une chose dure une heure (comme dans ce qui est publié, `busySlots`) */
const USUAL = 1
/** Un trou plus court qu'une demi-heure n'est pas du temps libre */
const SHORT = .5
export const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60
const endOf = (i: Timed) => (!i.end ? Math.min(DAY_END, hourOf(i.start) + USUAL) : dayKey(i.end) !== dayKey(i.start) ? DAY_END : hourOf(i.end))

/** Première heure affichée : la nuit vide est repliée, mais un GP à 5 h (ou `now`, s'il est plus tôt) reste visible */
export const firstHour = (items: Timed[], now?: Date) => Math.min(7, ...items.map((i) => i.start.getHours()), ...(now ? [now.getHours()] : []))

export function dayRows<T extends Timed>(items: T[], now?: Date): DayRow<T>[] {
  const list = [...items].sort((a, b) => a.start.getTime() - b.start.getTime() || endOf(b) - endOf(a)), rows: DayRow<T>[] = []
  /** Fin de la dernière ligne, puis fin de ce qui dure le plus longtemps */
  let at = firstHour(items, now), busy = at, over: T | undefined
  const fill = (to: number) => {
    const end = Math.min(busy, to)
    if (over && end - at >= SHORT) rows.push({ over, from: at, to: end })
    if (to - Math.max(at, busy) >= SHORT) rows.push({ from: Math.max(at, busy), to })
  }
  list.forEach((item, i) => {
    const from = hourOf(item.start), end = endOf(item), next = list[i + 1]
    fill(from)
    at = next ? Math.max(from, Math.min(end, hourOf(next.start))) : end
    rows.push({ item, from, to: at })
    if (end >= busy) { busy = end; over = item }
  })
  fill(DAY_END)
  return rows
}

/** Heure touchée dans une ligne (`part` : de 0 en haut à 1 en bas), à la demi-heure près */
export function hourAt(r: Pick<DayRow<unknown>, 'from' | 'to'>, part: number): string {
  const h = Math.min(DAY_END - .5, Math.max(Math.ceil(r.from * 2) / 2, Math.floor((r.from + (r.to - r.from) * part) * 2) / 2))
  return `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`
}
/** Heures écrites dans un long temps libre : une sur deux, loin de ses bords */
export const marks = (r: Pick<DayRow<unknown>, 'from' | 'to'>) => (r.to - r.from < 3 ? [] : Array.from({ length: DAY_END }, (_, h) => h).filter((h) => h % 2 === 0 && h - r.from >= 1.25 && r.to - h >= .75))
export const hourLabel = (h: number) => (h >= DAY_END ? 'minuit' : `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`)
