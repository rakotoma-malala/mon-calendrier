// Jours pas comme les autres : match du PSG, course, anniversaire du propriétaire (couleurs de l'accueil).
import type { SportEvent } from './types'
import { dayKey } from './dates'

export interface SpecialDay { kind: 'psg' | 'gp' | 'fete'; title: string; at?: Date }

export const isPsg = (title: string) => /\bPSG\b|Paris Saint[- ]Germain/i.test(title)
/**
 * Matchs du PSG et courses de F1 à suivre : commencés depuis moins de 12 h et sans résultat officiel dans les données
 * (elles ne sont relues que le matin : le direct prend le relais jusque-là).
 */
export const liveEvents = <E extends Pick<SportEvent, 'section' | 'title' | 'start' | 'result' | 'tag' | 'veiled'>>(sports: E[], now: Date): E[] =>
  sports.filter((e) => {
    const ago = now.getTime() - new Date(e.start).getTime()
    return ago >= 0 && ago < 12 * 3600e3 && !e.result && !e.veiled && (e.section === 'foot' ? isPsg(e.title) : e.section === 'moto' && e.tag === 'F1')
  })

const BIRTHDAY = '04-26'

export function specialDay(day: string, sports: Pick<SportEvent, 'section' | 'title' | 'start' | 'noTime'>[]): SpecialDay | null {
  if (day.slice(5) === BIRTHDAY) return { kind: 'fete', title: 'Ton anniversaire' }
  const on = (section: SportEvent['section']) => sports.filter((e) => e.section === section && dayKey(new Date(e.start)) === day)
  const psg = on('foot').find((e) => isPsg(e.title)), gp = on('moto')[0]
  const e = psg ?? gp
  return e ? { kind: psg ? 'psg' : 'gp', title: e.title, ...(e.noTime ? {} : { at: new Date(e.start) }) } : null
}
