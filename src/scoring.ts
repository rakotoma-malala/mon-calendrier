// Barème des pronos, sans aucune donnée de l'app : aussi utilisé par la page du défi (src/pages/Defi.tsx).
import { isPsg } from './special'
import type { Outcome, Prediction, SportEvent } from './types'

/** Quel prono pour cet événement ? */
export const kindOf = (e: Pick<SportEvent, 'section' | 'title' | 'tag'>): Prediction['kind'] | undefined =>
  e.section === 'foot' && isPsg(e.title) ? 'psg' : e.section === 'moto' && e.tag === 'F1' ? 'gp' : undefined

export function outcomeOf(e: Pick<SportEvent, 'result' | 'podium'>, kind: Prediction['kind']): Outcome | undefined {
  if (kind === 'gp') return e.podium?.length === 3 ? { podium: e.podium } : undefined
  const m = /^(\d+)\s*[–-]\s*(\d+)$/.exec(e.result ?? '')
  return m ? { score: [+m[1], +m[2]] } : undefined
}

export interface Verdict { points: number; max: number; label: string }
/** Match : 3 score exact, 2 bon écart, 1 bon résultat. GP : 2 par pilote à sa place, 1 s'il est ailleurs sur le podium */
export function verdict(p: Prediction): Verdict | undefined {
  if (p.kind === 'psg' && p.score && p.result?.score) {
    const [a, b] = p.score, [x, y] = p.result.score
    if (a === x && b === y) return { points: 3, max: 3, label: 'Score exact' }
    if (Math.sign(a - b) !== Math.sign(x - y)) return { points: 0, max: 3, label: 'À côté' }
    return a - b === x - y ? { points: 2, max: 3, label: 'Bon écart' } : { points: 1, max: 3, label: 'Bon résultat' }
  }
  if (p.kind === 'gp' && p.podium && p.result?.podium) {
    const real = p.result.podium, at = p.podium.filter((d, i) => real[i] === d).length, on = p.podium.filter((d) => real.includes(d)).length
    return { points: at + on, max: 6, label: at === 3 ? 'Podium parfait' : on === 3 ? 'Les 3, dans le désordre' : on ? `${on} pilote${on > 1 ? 's' : ''} sur 3` : 'À côté' }
  }
  return undefined
}
