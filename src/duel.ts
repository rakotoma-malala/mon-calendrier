// ---------------------------------------------------------------------------
// Défi pronos : les potes pronostiquent les matchs du PSG contre toi. Règles pures (testées), sans store :
// utilisées par l'app et par la page publique src/pages/Defi.tsx. Serveur : supabase/partage.sql.
// ---------------------------------------------------------------------------
import { kindOf, outcomeOf, verdict } from './scoring'
import type { Prediction, SportEvent } from './types'

export type Score = [number, number]
/** Match publié : rien d'autre que l'affiche, ton prono et le résultat */
export interface DuelMatch { id: string; title: string; start: string; pick: Score | null; result: Score | null }
/** Ce que la page reçoit : `pick` seulement si on a déjà joué ou si le match a commencé */
export interface DuelView {
  nick?: string
  matches: (DuelMatch & { /** Il a déjà mis son prono */ ready: boolean; /** Potes qui ont joué ce match */ count: number })[]
  picks: { /** Identifiant opaque de la personne */ p: string; n: string; m: string; a: number; b: number; me: boolean }[]
}

const AHEAD = 30 * 86400e3, NEXT = 6, KEPT = 60

/** Matchs à publier : ceux joués depuis l'ouverture du défi, et les prochains */
export function duelMatches(sports: SportEvent[], predictions: Prediction[], since: string, now: Date): DuelMatch[] {
  const mine = new Map(predictions.filter((p) => p.kind === 'psg').map((p) => [p.id, p]))
  const from = new Date(`${since}T00:00`)
  const all = new Map<string, DuelMatch>()
  // Un match sorti du calendrier (nouvelle saison) reste connu par son prono
  for (const p of mine.values()) all.set(p.id, { id: p.id, title: p.title, start: p.start, pick: p.score ?? null, result: p.result?.score ?? null })
  for (const e of sports) if (kindOf(e) === 'psg') all.set(e.id, { id: e.id, title: e.title, start: e.start, pick: mine.get(e.id)?.score ?? null, result: outcomeOf(e, 'psg')?.score ?? mine.get(e.id)?.result?.score ?? null })
  const list = [...all.values()].map((m) => ({ ...m, start: new Date(m.start).toISOString() })).sort((a, b) => a.start.localeCompare(b.start))
  const past = list.filter((m) => new Date(m.start) >= from && new Date(m.start) <= now), next = list.filter((m) => new Date(m.start) > now && new Date(m.start).getTime() <= now.getTime() + AHEAD)
  return [...past.slice(-KEPT), ...next.slice(0, NEXT)]
}

const points = (score: Score, result: Score) => verdict({ id: '', kind: 'psg', title: '', start: '', score, result: { score: result } })!
export const duelVerdict = (score: Score | null, result: Score | null) => (score && result ? points(score, result) : undefined)

export interface Rank { key: string; name: string; points: number; played: number; exact: number; me?: boolean; owner?: boolean; /** Place, partagée en cas d'égalité */ place: number }
/** Classement sur les matchs finis : points, puis scores exacts, puis moins de matchs joués */
export function duelRanking(v: Pick<DuelView, 'matches' | 'picks'>, owner: string): Rank[] {
  const rows = new Map<string, Rank>()
  const add = (key: string, name: string, extra: Partial<Rank>, score: Score, result: Score) => {
    const r = rows.get(key) ?? { key, name, points: 0, played: 0, exact: 0, place: 0, ...extra }, x = points(score, result)
    rows.set(key, { ...r, name, points: r.points + x.points, played: r.played + 1, exact: r.exact + (x.points === x.max ? 1 : 0) })
  }
  for (const m of v.matches) {
    if (!m.result) continue
    if (m.pick) add('owner', owner, { owner: true }, m.pick, m.result)
    for (const p of v.picks) if (p.m === m.id) add(p.p, p.n, { me: p.me }, [p.a, p.b], m.result)
  }
  const list = [...rows.values()].sort((a, b) => b.points - a.points || b.exact - a.exact || a.played - b.played || a.name.localeCompare(b.name))
  const same = (a: Rank, b?: Rank) => !!b && a.points === b.points && a.exact === b.exact
  list.forEach((r, i) => { r.place = same(r, list[i - 1]) ? list[i - 1].place : i + 1 })
  return list
}
