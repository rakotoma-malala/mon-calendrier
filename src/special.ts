// Jours pas comme les autres : match du PSG, course, anniversaire du propriétaire (couleurs de l'accueil).
import type { SportEvent } from './types'
import { dayKey } from './dates'

export interface SpecialDay { kind: 'psg' | 'gp' | 'fete'; title: string; at?: Date }

export const isPsg = (title: string) => /\bPSG\b|Paris Saint[- ]Germain/i.test(title)
/**
 * Match du PSG à suivre : commencé depuis moins de 12 h et sans résultat officiel dans les données
 * (elles ne sont relues que le matin : le direct prend le relais jusque-là).
 */
export const liveEvent = <E extends Pick<SportEvent, 'section' | 'title' | 'start' | 'result'>>(sports: E[], now: Date): E | undefined =>
  sports.find((e) => { const ago = now.getTime() - new Date(e.start).getTime(); return e.section === 'foot' && !e.result && ago >= 0 && ago < 12 * 3600e3 && isPsg(e.title) })

const BIRTHDAY = '04-26'

export function specialDay(day: string, sports: Pick<SportEvent, 'section' | 'title' | 'start'>[]): SpecialDay | null {
  if (day.slice(5) === BIRTHDAY) return { kind: 'fete', title: 'Ton anniversaire' }
  const on = (section: SportEvent['section']) => sports.filter((e) => e.section === section && dayKey(new Date(e.start)) === day)
  const psg = on('foot').find((e) => isPsg(e.title)), gp = on('moto')[0]
  const e = psg ?? gp
  return e ? { kind: psg ? 'psg' : 'gp', title: e.title, at: new Date(e.start) } : null
}
