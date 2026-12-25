// ---------------------------------------------------------------------------
// « Je fais quoi ce soir ? » : le temps libre de la soirée, et ce qui tient dedans parmi ce que tu as déjà
// (séries, films, livres, jeux, Lego, lieux à tester, matchs du soir). Règles pures, testées.
// ---------------------------------------------------------------------------
import { isPlan, type AgendaDay, type AgendaItem } from './agenda'
import type { AppData, SectionId } from './types'
import { PLACE_KINDS } from './places'
import { dayKey } from './dates'
import { isBack } from './progress'

export interface Evening { from: Date; to: Date; minutes: number }
export interface Idea {
  id: string
  section: SectionId
  /** Une famille est tirée d'abord, puis une idée dedans : 40 films à voir n'écrasent pas le reste */
  family: string
  icon: string
  title: string
  why: string
  /** Temps qu'il faut, en minutes */
  need: number
}

const HOUR = 3600e3
const at = (day: string, h: number) => { const d = new Date(`${day}T00:00`); d.setHours(h); return d }

/** Plus long moment libre entre la fin du travail (18 h au plus tôt) et minuit, à partir de maintenant */
export function freeTonight(day: string, d: Pick<AgendaDay, 'events' | 'presence'>, now: Date): Evening {
  const end = at(day, 24)
  const start = new Date(Math.max(now.getTime(), at(day, 18).getTime(), ...d.presence.map((p) => new Date(p.end ?? p.start).getTime())))
  const busy = d.events.filter(isPlan)
    .map((i): [number, number] => { const s = new Date(i.start).getTime(); return [s, i.end ? new Date(i.end).getTime() : s + 2 * HOUR] }) // sans fin notée : 2 h
    .filter(([, e]) => e > start.getTime()).sort((a, b) => a[0] - b[0])
  let best: [number, number] = [start.getTime(), start.getTime()], from = start.getTime()
  for (const [s, e] of [...busy, [end.getTime(), end.getTime()] as [number, number]]) {
    if (s - from > best[1] - best[0]) best = [from, Math.min(s, end.getTime())]
    from = Math.max(from, e)
  }
  return { from: new Date(best[0]), to: new Date(best[1]), minutes: Math.max(0, Math.round((best[1] - best[0]) / 60e3)) }
}

const hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function eveningIdeas(data: Pick<AppData, 'medias' | 'games' | 'legos' | 'places'>, matches: AgendaItem[], e: Evening): Idea[] {
  const serie = data.medias.filter((m) => m.kind === 'serie' && (m.status !== 'termine' || isBack(m, dayKey(e.from))))
  const all: Idea[] = [
    ...matches.filter((m) => m.kind === 'match' && !m.allDay && new Date(m.start) >= e.from && new Date(m.start) < e.to)
      .map((m) => ({ id: m.id, section: m.section, family: 'match', icon: { foot: '⚽', esport: '🎮', moto: '🏎️' }[m.section as 'foot'], title: m.title, why: `En direct à ${hm(new Date(m.start))}`, need: 0 })),
    ...serie.map((m) => ({ id: m.id, section: 'medias' as const, family: 'serie', icon: '📺', title: m.title, why: m.status === 'en-cours' ? (m.progress?.trim() ? `Tu en es à ${m.progress.trim()}` : 'Série en cours') : m.status === 'termine' ? 'La suite est sortie' : 'Série à commencer', need: 50 })),
    ...data.medias.filter((m) => m.kind === 'film' && m.status === 'a-voir').map((m) => ({ id: m.id, section: 'medias' as const, family: 'film', icon: '🎬', title: m.title, why: 'Dans tes films à voir', need: 120 })),
    ...data.medias.filter((m) => m.kind === 'livre' && m.status === 'en-cours').map((m) => ({ id: m.id, section: 'medias' as const, family: 'livre', icon: '📖', title: m.title, why: m.progress?.trim() ? `Tu en es à ${m.progress.trim()}` : 'Livre en cours', need: 20 })),
    ...data.games.filter((g) => g.status === 'en-cours').map((g) => ({ id: g.id, section: 'jeux' as const, family: 'jeu', icon: '🕹️', title: g.title, why: ['Partie en cours', g.platform].filter(Boolean).join(' · '), need: 45 })),
    ...data.legos.filter((l) => l.status === 'en-cours' || l.status === 'a-construire').map((l) => ({ id: l.id, section: 'lego' as const, family: 'lego', icon: '🧱', title: l.name, why: l.status === 'en-cours' ? 'Construction en cours' : 'Encore dans sa boîte', need: 60 })),
    // Sortir : pas après 21 h
    ...(e.from.getHours() < 21 ? data.places.filter((p) => p.status === 'a-tester').map((p) => ({ id: p.id, section: 'lieux' as const, family: 'lieu', icon: PLACE_KINDS[p.kind][0], title: p.name, why: ['À tester', p.where].filter(Boolean).join(' · '), need: 90 })) : []),
  ]
  return all.filter((i) => i.need <= e.minutes)
}

/** Une autre idée : d'abord une famille (pas la même que juste avant), puis une idée pas encore vue */
export function drawIdea(ideas: Idea[], seen: string[], rnd = Math.random): Idea | undefined {
  const last = ideas.find((i) => i.id === seen.at(-1))
  const fresh = ideas.filter((i) => !seen.includes(i.id))
  const pool = fresh.length ? fresh : ideas.filter((i) => i !== last)
  const families = [...new Set(pool.map((i) => i.family))]
  const other = families.filter((f) => f !== last?.family)
  const from = other.length ? other : families
  const family = from[Math.floor(rnd() * from.length)]
  const list = pool.filter((i) => i.family === family)
  return list[Math.floor(rnd() * list.length)] ?? ideas[0]
}
