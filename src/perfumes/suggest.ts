// « Je mets quoi aujourd'hui ? » : classe la collection selon la saison, la journée prévue et le temps passé
// depuis la dernière fois, avec la raison en clair.
import type { Perfume } from '../types'
import { keyToDate } from '../dates'
import { lastWorn, seasonOf, type Log } from './log'

export interface DayPlan {
  /** Au bureau (pas en télétravail) */
  office?: boolean
  /** Sortie perso ce soir */
  evening?: string
  /** C'est un rendez-vous pris depuis le lien partagé */
  date?: boolean
}
export interface Pick { p: Perfume; why: string }

const has = (p: Perfume, m: string) => p.moments.some((x) => x.replace(/\u2011/g, '-').startsWith(m))

export function rankPerfumes(all: Perfume[], log: Log, day: string, plan: DayPlan = {}): Pick[] {
  const season = seasonOf(day)
  return all.map((p) => {
    const why: string[] = []
    let score = 0
    if (p.seasons.includes(season)) { score += 3; why.push('de saison') } else if (!p.seasons.length) score += 1
    if (plan.evening && (has(p, 'Soirée') || (plan.date && has(p, 'Rendez-vous')))) { score += 2; why.push(`parfait pour « ${plan.evening} »`) }
    else if (plan.office && has(p, 'Bureau')) { score += 2; why.push('sage pour le bureau') }
    const worn = lastWorn(log, p.id)
    const days = worn ? Math.round((keyToDate(day).getTime() - keyToDate(worn).getTime()) / 86400e3) : undefined
    if (days === undefined) { score += 2.5; why.push('jamais porté') }
    else { score += Math.min(days, 30) / 12 - (days <= 1 ? 4 : 0); if (days >= 5) why.push(`pas porté depuis ${days} jours`) }
    return { p, score, why: why.join(', ') || 'pour changer' }
  }).sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name)).map(({ p, why }) => ({ p, why }))
}

/** Au sort parmi les meilleurs qu'on n'a pas encore proposés ; tout vu : on recommence */
export function another(ranked: Pick[], seen: string[], rnd = Math.random): Pick | undefined {
  const top = ranked.slice(0, Math.max(5, Math.ceil(ranked.length / 2)))
  const fresh = top.filter((x) => !seen.includes(x.p.id))
  const from = fresh.length ? fresh : top.filter((x) => x.p.id !== seen.at(-1))
  return from[Math.floor(rnd() * from.length)] ?? ranked[0]
}
