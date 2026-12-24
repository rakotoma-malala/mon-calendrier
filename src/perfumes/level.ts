// Ce qu'il reste dans un flacon : estimation d'après sa taille, le dernier niveau noté et les jours portés.
import type { Perfume } from '../types'
import { frequency, type Log } from './log'

/** Environ 5 pschitts de 0,1 mL par jour porté */
export const ML_PER_DAY = 0.5
export const LEVELS: [part: number, label: string][] = [[1, 'Plein'], [0.75, '¾'], [0.5, 'Moitié'], [0.25, '¼'], [0.1, 'Presque vide']]

export function mlOf(size?: string): number | undefined {
  const s = (size ?? '').toLowerCase().replace(',', '.')
  const n = Number(s.match(/(\d+(?:\.\d+)?)\s*m?l\b/)?.[1] ?? s.match(/\d+(?:\.\d+)?/)?.[0])
  return n || (/[ée]chantillon|sample/.test(s) ? 2 : undefined)
}

export interface Left { p: Perfume; part: number; days: number }
/** Du plus vide au plus plein ; seulement les flacons dont la taille est connue et qui ont servi (ou un niveau noté) */
export function bottlesLeft(perfumes: Perfume[], log: Log): Left[] {
  return perfumes.filter((p) => p.list === 'collection' && !p.finished).flatMap((p) => {
    const ml = mlOf(p.size)
    if (!ml) return []
    const worn = frequency(log, (d) => !p.level || d > p.level.at).find((x) => x.id === p.id)?.count ?? 0
    if (!worn && !p.level) return []
    const left = Math.max(0, ml * (p.level?.part ?? 1) - worn * ML_PER_DAY)
    return [{ p, part: left / ml, days: Math.floor(left / ML_PER_DAY) }]
  }).sort((a, b) => a.days - b.days || a.p.name.localeCompare(b.p.name))
}
export const almostEmpty = (x: Left) => x.days <= 12 || x.part <= 0.12
