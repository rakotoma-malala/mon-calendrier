// ---------------------------------------------------------------------------
// Temps de trajet : quand partir, et ce que le panneau de l'accueil compte à rebours. Règles pures, testées.
// ---------------------------------------------------------------------------

interface Dated { start: string; allDay?: boolean; travel?: number }

/** Durées proposées, en minutes */
export const TRAVELS = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 240]
/** « 50 min », « 1 h », « 1 h 15 » */
export const travelLabel = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`)

export const leaveAt = (e: Dated): Date | undefined => (e.travel && !e.allDay ? new Date(new Date(e.start).getTime() - e.travel * 60e3) : undefined)
const time = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
/** « Pars à 19:10 » (« la veille à 23:40 » si le trajet passe minuit) */
export function leaveLabel(e: Dated): string | undefined {
  const d = leaveAt(e)
  return d && `Pars ${d.toDateString() === new Date(e.start).toDateString() ? 'à' : 'la veille à'} ${time(d)}`
}

/** Après l'heure de partir, le panneau le dit encore pendant 10 min */
const GRACE = 10 * 60e3
export interface Next<T> { item: T; /** Ce qui est compté à rebours */ at: Date; /** `at` est l'heure de partir */ leave: boolean }
/** Bientôt l'heure de partir : le panneau passe tout en haut de l'accueil */
const SOON = 90 * 60e3
export const leavingSoon = (n: Next<unknown> | undefined, now: Date) => !!n?.leave && n.at.getTime() - now.getTime() <= SOON

/** La prochaine chose à faire : partir, ou commencer. Un dîner à 19 h 30 avec 50 min de route passe avant un appel à 19 h */
export function nextMove<T extends Dated>(items: T[], now: Date): Next<T> | undefined {
  return items.filter((i) => new Date(i.start) >= now).map((item): Next<T> => {
    const go = leaveAt(item)
    return go && go.getTime() >= now.getTime() - GRACE ? { item, at: go, leave: true } : { item, at: new Date(item.start), leave: false }
  }).sort((a, b) => a.at.getTime() - b.at.getTime())[0]
}
