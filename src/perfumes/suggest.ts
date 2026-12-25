// « Je mets quoi aujourd'hui ? » : classe la collection selon la saison, la journée prévue et le temps passé
// depuis la dernière fois, avec la raison en clair.
import type { Perfume } from '../types'
import { daysBetween } from '../dates'
import { drawOther } from '../draw'
import { seasonsFor } from '../weather'
import { lastWorn, seasonOf, type Log } from './log'

export interface DayPlan {
  /** Au bureau (pas en télétravail) */
  office?: boolean
  /** Sortie perso ce soir */
  evening?: string
  /** C'est un rendez-vous pris depuis le lien partagé */
  date?: boolean
  /** Température la plus haute du jour (météo activée) */
  temp?: number
}
export interface Pick { p: Perfume; why: string }

const has = (p: Perfume, m: string) => p.moments.some((x) => x.replace(/\u2011/g, '-').startsWith(m))

export function rankPerfumes(all: Perfume[], log: Log, day: string, plan: DayPlan = {}): Pick[] {
  const season = seasonOf(day)
  return all.map((p) => {
    const why: string[] = []
    let score = 0
    // Avec la météo, la température du jour compte plus que le calendrier (un 22° d'avril n'est pas un 9° d'avril)
    const fits = plan.temp !== undefined && seasonsFor(plan.temp).some((s) => p.seasons.includes(s))
    if (fits) { score += 3; why.push(`fait pour ${Math.round(plan.temp!)}°`) }
    else if (p.seasons.includes(season)) { score += plan.temp === undefined ? 3 : 1.5; why.push('de saison') } else if (!p.seasons.length) score += 1
    if (plan.evening && (has(p, 'Soirée') || (plan.date && has(p, 'Rendez-vous')))) { score += 2; why.push(`parfait pour «\u00a0${plan.evening}\u00a0»`) }
    else if (plan.office && has(p, 'Bureau')) { score += 2; why.push('sage pour le bureau') }
    const worn = lastWorn(log, p.id)
    const days = worn ? daysBetween(worn, day) : undefined
    if (days === undefined) { score += 2.5; why.push('jamais porté') }
    else { score += Math.min(days, 30) / 12 - (days <= 1 ? 4 : 0); if (days >= 5) why.push(`pas porté depuis ${days} jours`) }
    return { p, score, why: why.join(', ') || 'pour changer' }
  }).sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name)).map(({ p, why }) => ({ p, why }))
}

/** Au sort parmi les meilleurs qu'on n'a pas encore proposés */
export function another(ranked: Pick[], seen: string[], rnd = Math.random): Pick | undefined {
  const top = ranked.slice(0, Math.max(5, Math.ceil(ranked.length / 2)))
  const id = drawOther(top.map((x) => x.p), seen, rnd)?.id
  return top.find((x) => x.p.id === id)
}
