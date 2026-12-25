// ---------------------------------------------------------------------------
// Mode sans spoil : les résultats récents (foot, esport, F1 et MotoGP) restent cachés jusqu'à ce que tu demandes à les voir.
// `StoreProvider` passe tout le calendrier par `veil` : aucun écran n'a à y penser, un résultat caché n'arrive
// nulle part (agenda, recherche, pronos, trophées, bilans). Règles pures, testées.
// ---------------------------------------------------------------------------
import type { AppData, SportEvent } from './types'

const KEPT = 7 * 86400e3, SECTIONS: SportEvent['section'][] = ['foot', 'esport', 'moto']
type Spoil = AppData['spoil']
type Ref = Pick<SportEvent, 'id' | 'start'>

/** Commencé depuis moins de 7 jours et pas encore révélé (le mode doit être activé) */
export function isSecret(spoil: Spoil, e: Ref, now: Date): boolean {
  const ago = now.getTime() - new Date(e.start).getTime()
  return !!spoil && ago >= 0 && ago < KEPT && !spoil.seen.includes(e.id)
}

/** Le calendrier sans les résultats à cacher ; même liste si le mode est coupé */
export function veil(sports: SportEvent[], spoil: Spoil, now: Date): SportEvent[] {
  if (!spoil) return sports
  return sports.map((e) => {
    if (!SECTIONS.includes(e.section) || !(e.result || e.podium || e.maps?.length) || !isSecret(spoil, e, now)) return e
    const { result: _r, podium: _p, maps: _m, ...rest } = e
    return { ...rest, veiled: true }
  })
}

/** Un match ou une course de cette section est encore secret : son classement et ses actus le trahiraient */
export const gives = (sports: SportEvent[], spoil: Spoil, section: SportEvent['section'], now: Date) => sports.some((e) => e.section === section && isSecret(spoil, e, now))

export const spoilOps = {
  /** Les pronos dont le résultat vient d'arriver l'oublient : `settle` le remettra une fois révélé */
  on: (d: AppData, now: Date): AppData => {
    const spoil = { seen: [] }
    return { ...d, spoil, predictions: d.predictions.map((p) => (p.result && isSecret(spoil, p, now) ? { ...p, result: undefined } : p)) }
  },
  off: (d: AppData): AppData => ({ ...d, spoil: undefined }),
  /** Les 100 derniers suffisent : au bout de 7 jours, tout se montre */
  reveal: (d: AppData, ids: string[]): AppData => (d.spoil ? { ...d, spoil: { seen: [...new Set([...d.spoil.seen, ...ids])].slice(-100) } } : d),
}
