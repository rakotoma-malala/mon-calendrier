import { useStore } from './store'
import type { WorkSettings } from './types'

/** Réglages Travail (journée, statut des jours, réunions, compteurs) et leur modification */
export function useWork() {
  const { data, update } = useStore()
  const w = data.work
  const set = (fn: (w: WorkSettings) => WorkSettings, undoLabel?: string) => update((d) => ({ ...d, work: fn(d.work) }), undoLabel)
  return [w, set] as const
}
