// ---------------------------------------------------------------------------
// Pronostics : score des matchs du PSG, podium des GP de F1. Points, bilan, et copie du vrai résultat dès
// qu'il est connu. Barème : src/scoring.ts ; écriture : `usePredictions`.
// ---------------------------------------------------------------------------
import { useEffect } from 'react'
import { useStore } from './store'
import { kindOf, outcomeOf, verdict } from './scoring'
import type { Prediction, SportEvent } from './types'

export { kindOf, outcomeOf, verdict }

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
