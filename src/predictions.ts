// ---------------------------------------------------------------------------
// Pronostics : score des matchs du PSG, podium des GP de F1. Points, bilan, et copie du vrai résultat dès
// qu'il est connu. Règles pures (testées) ; écriture : `usePredictions`.
// ---------------------------------------------------------------------------
import { useEffect } from 'react'
import { useStore } from './store'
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

export function tally(list: Prediction[]) {
  const v = list.map(verdict).filter((x) => !!x)
  const points = v.reduce((n, x) => n + x.points, 0), max = v.reduce((n, x) => n + x.max, 0), share = max ? points / max : 0
  return { points, played: v.length, share, title: v.length < 3 ? undefined : share >= 0.55 ? 'Vrai expert' : share >= 0.3 ? 'Ça se défend' : 'Gros mytho' }
}

/** Prochain événement à pronostiquer (pas encore commencé), au plus dans `hours` heures */
export const nextToPredict = (sports: SportEvent[], now: Date, hours = Infinity, section?: SportEvent['section']) =>
  sports.filter((e) => { const left = new Date(e.start).getTime() - now.getTime(); return left > 0 && left <= hours * 3600e3 && kindOf(e) && (!section || e.section === section) })
    .sort((a, b) => a.start.localeCompare(b.start))[0] as SportEvent | undefined

/** Copie les résultats arrivés ; même objet si rien de nouveau. Un match renuméroté est retrouvé par sa date */
export function settle(list: Prediction[], sports: SportEvent[]): Prediction[] {
  let changed = false
  const next = list.map((p) => {
    if (p.result) return p
    const near = (e: SportEvent) => kindOf(e) === p.kind && Math.abs(new Date(e.start).getTime() - new Date(p.start).getTime()) < 36 * 3600e3
    const e = sports.find((x) => x.id === p.id) ?? sports.find(near), result = e && outcomeOf(e, p.kind)
    if (!result) return p
    changed = true
    return { ...p, result }
  })
  return changed ? next : list
}

export function usePredictions() {
  const { data, update } = useStore()
  return {
    list: data.predictions,
    of: (id: string) => data.predictions.find((p) => p.id === id),
    save: (p: Prediction) => update((d) => ({ ...d, predictions: [...d.predictions.filter((x) => x.id !== p.id), p] })),
  }
}

/** À l'ouverture : les résultats arrivés rejoignent les pronos */
export function PredictionUpkeep() {
  const { data, sports, update } = useStore()
  const waiting = settle(data.predictions, sports) !== data.predictions
  useEffect(() => { if (waiting) update((d) => ({ ...d, predictions: settle(d.predictions, sports) })) }, [waiting]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
