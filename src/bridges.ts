// ---------------------------------------------------------------------------
// Ponts : quels jours poser autour d'un férié pour enchaîner le plus de jours de repos. Les jours déjà
// posés comptent comme du repos. Règles pures, testées ; le partage RTT / congés reste `planDays` (src/work.ts).
// ---------------------------------------------------------------------------
import { addDays, dayKey, keyToDate } from './dates'
import { holidayOf, isWorkday } from './work'
import type { WorkSettings } from './types'

export interface Bridge {
  /** Jours à poser */
  take: string[]
  /** Repos d'affilée, inclus */
  from: string
  to: string
  off: number
  /** Fériés en semaine compris dans ce repos */
  holidays: string[]
}

/** Au plus une semaine posée d'un coup */
const MAX_TAKE = 5
const ratio = (b: Bridge) => b.off / b.take.length

/** Ponts à prendre entre deux jours : par férié, le plus rentable, puis le plus long s'il ajoute vraiment du repos */
export function bridges(w: WorkSettings, from: string, until: string): Bridge[] {
  const isOff = (k: string) => !isWorkday(k) || w.days[k] === 'conge' || w.days[k] === 'rtt'
  // Suites de jours de repos, avec les jours travaillés qui suivent chacune
  const runs: { from: string; to: string; off: number; gap: string[] }[] = []
  for (let d = addDays(keyToDate(from), -12), end = dayKey(addDays(keyToDate(until), 14)); dayKey(d) <= end; d = addDays(d, 1)) {
    const k = dayKey(d), last = runs.at(-1)
    if (!isOff(k)) last?.gap.push(k)
    else if (last && !last.gap.length) { last.to = k; last.off++ }
    else runs.push({ from: k, to: k, off: 1, gap: [] })
  }
  const all: Bridge[] = []
  for (let i = 0; i < runs.length; i++) {
    const take: string[] = []
    let off = runs[i].off
    for (let j = i + 1; j < runs.length; j++) {
      take.push(...runs[j - 1].gap)
      off += runs[j - 1].gap.length + runs[j].off
      if (take.length > MAX_TAKE) break
      const holidays: string[] = []
      for (let d = keyToDate(runs[i].from); dayKey(d) <= runs[j].to; d = addDays(d, 1)) if (holidayOf(dayKey(d)) && d.getDay() % 6) holidays.push(dayKey(d))
      if (holidays.length && take[0] >= from && take.at(-1)! <= until) all.push({ take: [...take], from: runs[i].from, to: runs[j].to, off, holidays })
    }
  }
  const out = new Map<string, Bridge>()
  for (const h of new Set(all.flatMap((b) => b.holidays))) {
    const mine = all.filter((b) => b.holidays.includes(h))
    const best = [...mine].sort((a, b) => ratio(b) - ratio(a) || a.take.length - b.take.length || b.from.localeCompare(a.from))[0]
    const long = [...mine].sort((a, b) => b.off - a.off || a.take.length - b.take.length)[0]
    for (const b of long.off >= best.off + 3 ? [best, long] : [best]) out.set(b.take.join(), b)
  }
  return [...out.values()].sort((a, b) => a.take[0].localeCompare(b.take[0]) || a.take.length - b.take.length)
}

/** Le plus de repos par jour posé */
export const bestBridge = (list: Bridge[]) => [...list].sort((a, b) => ratio(b) - ratio(a) || a.from.localeCompare(b.from))[0] as Bridge | undefined

const day = (k: string, month = true) => keyToDate(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', ...(month ? { month: 'short' } : {}) })
/** « ven. 7 mai », « du lun. 3 au ven. 7 mai », « lun. 10 mai et mer. 12 mai » */
export function takeLabel(take: string[]) {
  const a = take[0], b = take.at(-1)!
  if (a === b) return day(a)
  const run = take.every((k, i) => !i || k === nextWorkday(take[i - 1]))
  return run && take.length > 2 ? `du ${day(a, a.slice(0, 7) !== b.slice(0, 7))} au ${day(b)}` : take.map((k, i) => day(k, i === take.length - 1 || k.slice(0, 7) !== b.slice(0, 7))).join(', ').replace(/, ([^,]*)$/, ' et $1')
}
function nextWorkday(k: string) { let d = addDays(keyToDate(k), 1); while (!(d.getDay() % 6)) d = addDays(d, 1); return dayKey(d) }
/** « du jeu. 6 au dim. 9 mai » */
export const restLabel = (b: Pick<Bridge, 'from' | 'to'>) => `du ${day(b.from, b.from.slice(0, 7) !== b.to.slice(0, 7))} au ${day(b.to)}`
