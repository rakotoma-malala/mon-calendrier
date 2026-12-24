// ---------------------------------------------------------------------------
// Événements perso qui se répètent (sport du mardi, anniversaires) : un seul événement enregistré, ses
// « fois » calculées ici. Une fois modifiée à part devient un événement normal, et son jour passe dans `skip`.
// ---------------------------------------------------------------------------
import type { Repeat, UserEvent } from './types'
import { addDays, dayInMonth, dayKey, keyToDate } from './dates'

export const REPEATS: Record<Repeat, string> = {
  semaine: 'Toutes les semaines', quinzaine: 'Une semaine sur deux', mois: 'Tous les mois', an: 'Tous les ans (anniversaire)',
}

const diffDays = (a: string, b: string) => Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86400e3)
/** Même heure locale, `n` jours plus tard (le changement d'heure ne décale rien) */
export const shiftIso = (iso: string, n: number) => addDays(new Date(iso), n).toISOString()

/** « tous les mardis », « un mardi sur deux », « tous les mois », « tous les ans » */
export function repeatLabel(e: Pick<UserEvent, 'repeat' | 'start'>) {
  const day = new Date(e.start).toLocaleDateString('fr-FR', { weekday: 'long' })
  return e.repeat === 'semaine' ? `tous les ${day}s` : e.repeat === 'quinzaine' ? `un ${day} sur deux` : e.repeat === 'mois' ? 'tous les mois' : 'tous les ans'
}

/** Jours où l'événement a lieu entre `from` et `until` inclus, fois supprimées exclues */
export function repeatDays(e: UserEvent, from: string, until: string): string[] {
  const base = dayKey(new Date(e.start))
  const [y, m, d] = base.split('-').map(Number)
  const stop = e.repeatUntil && e.repeatUntil < until ? e.repeatUntil : until
  const step = e.repeat === 'quinzaine' ? 14 : 7
  const nth = (i: number) => (e.repeat === 'an' ? dayInMonth(y + i, m - 1, d) : e.repeat === 'mois' ? dayInMonth(y, m - 1 + i, d) : dayKey(new Date(y, m - 1, d + step * i)))
  // Une série ouverte depuis des années : on part directement près de `from`
  const first = base >= from ? 0 : Math.max(0, Math.floor(diffDays(base, from) / (e.repeat === 'an' ? 366 : e.repeat === 'mois' ? 31 : step)) - 1)
  const out: string[] = []
  for (let i = first, k = nth(i); k <= stop; k = nth(++i)) if (k >= from && !e.skip?.includes(k)) out.push(k)
  return out
}

/** La « fois » du jour `day` : mêmes champs, dates déplacées */
export function occurrenceOf(e: UserEvent, day: string): UserEvent {
  const n = diffDays(dayKey(new Date(e.start)), day)
  return { ...e, id: `rep-${e.id}-${day}`, start: shiftIso(e.start, n), end: e.end && shiftIso(e.end, n) }
}

/** Pour l'agenda : chaque événement répété est remplacé par ses fois */
export const expandRepeats = (events: UserEvent[], from: string, until: string): UserEvent[] =>
  events.flatMap((e) => (e.repeat ? repeatDays(e, from, until).map((k) => occurrenceOf(e, k)) : [e]))

/** Événement derrière un id d'agenda, et le jour de la fois touchée s'il se répète */
export function findEvent(events: UserEvent[], id: string): { event: UserEvent; day?: string } | undefined {
  const day = id.startsWith('rep-') ? id.slice(-10) : undefined
  const event = events.find((e) => e.id === (day ? id.slice(4, -11) : id))
  return event && { event, day }
}

export const repeatOps = {
  /** Supprime une seule fois */
  skip: (events: UserEvent[], id: string, day: string) => events.map((e) => (e.id === id ? { ...e, skip: [...(e.skip ?? []), day] } : e)),
  /** Modifie une seule fois : elle quitte la série et devient un événement normal */
  detach: (events: UserEvent[], id: string, day: string, once: UserEvent) => [...repeatOps.skip(events, id, day), { ...once, repeat: undefined, repeatUntil: undefined, skip: undefined }],
  /** Modifie toute la série depuis la fois du jour `day` : l'écart de date s'applique à toutes les fois */
  editAll: (events: UserEvent[], id: string, day: string, shown: UserEvent) => events.map((e) => {
    if (e.id !== id) return e
    if (!shown.repeat) return { ...shown, id, skip: undefined, repeatUntil: undefined } // ne se répète plus : reste la fois affichée
    const back = -diffDays(dayKey(new Date(e.start)), day), moved = diffDays(day, dayKey(new Date(shown.start)))
    return { ...shown, id, start: shiftIso(shown.start, back), end: shown.end && shiftIso(shown.end, back), skip: e.skip?.map((k) => dayKey(addDays(keyToDate(k), moved))) }
  }),
}
