// API publique d'ESPN (sans clé), lue directement depuis le téléphone : compos et direct des matchs du PSG,
// classement en direct des courses de F1.
const API = 'https://site.api.espn.com/apis/site/v2/sports/soccer'
const PSG_ESPN = '160'

export interface Player { name: string; num?: string; pos?: string; place?: number; starter: boolean }
export interface Team { name: string; formation?: string; players: Player[] }

async function get(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

/** Matchs déjà retrouvés (heure prévue → id ESPN) : le direct relit le même toutes les 30 s */
const known = new Map<string, string>()
/** Retrouve le match ESPN le plus proche de l'heure prévue (à 6 h près) */
export async function findPsgMatch(start: string): Promise<string | null> {
  const hit = known.get(start)
  if (hit) return hit
  const t = new Date(start).getTime()
  const lists = await Promise.allSettled([get(`${API}/all/teams/${PSG_ESPN}/schedule?fixture=true`), get(`${API}/all/teams/${PSG_ESPN}/schedule`)])
  const events = lists.flatMap((l) => (l.status === 'fulfilled' ? l.value.events ?? [] : []))
  if (!events.length && lists.every((l) => l.status === 'rejected')) throw (lists[0] as PromiseRejectedResult).reason
  const best = events
    .map((e: { id: string; date: string }) => ({ id: e.id, d: Math.abs(new Date(e.date).getTime() - t) }))
    .sort((a: { d: number }, b: { d: number }) => a.d - b.d)[0]
  if (!best || best.d >= 6 * 3600e3) return null
  known.set(start, best.id)
  return best.id
}

const summary = (id: string) => get(`${API}/all/summary?event=${id}`)

export async function lineups(id: string): Promise<Team[]> {
  const j = await summary(id)
  return (j.rosters ?? []).map((r: any) => ({
    name: r.team?.displayName ?? '',
    formation: r.formation,
    players: (r.roster ?? []).map((p: any) => ({
      name: p.athlete?.displayName ?? '?', num: p.jersey, pos: p.position?.abbreviation, place: p.formationPlace ? +p.formationPlace : undefined, starter: !!p.starter,
    })),
  })).filter((t: Team) => t.players.length)
}

export interface LiveSide { name: string; score: number; pens?: number; us: boolean }
export interface LiveMatch {
  /** pre = pas commencé, in = en cours, post = terminé, off = reporté ou annulé */
  state: 'pre' | 'in' | 'post' | 'off'
  /** « 67' », « Mi-temps », « Terminé »… ('' si ESPN ne le dit pas) */
  clock: string
  home: LiveSide
  away: LiveSide
  /** Buts et cartons rouges, dans l'ordre */
  facts: { min: string; who: string; us: boolean; kind: 'but' | 'pen' | 'csc' | 'rouge' }[]
}

const last = (name: string) => name.split(' ').slice(1).join(' ') || name

/** Lecture tolérante du résumé d'un match : tout champ absent est ignoré, jamais une erreur */
export function parseLive(j: any): LiveMatch | null {
  const c = j?.header?.competitions?.[0]
  const team = (k: string) => c?.competitors?.find((x: any) => x.homeAway === k)
  const h = team('home'), a = team('away')
  if (!h || !a) return null
  const type = c.status?.type ?? {}
  const name = String(type.name ?? '')
  const state: LiveMatch['state'] = type.state === 'in' ? 'in' : type.state === 'post' ? (type.completed === false ? 'off' : 'post') : /POSTPONED|CANCEL|ABANDON/.test(name) ? 'off' : 'pre'
  const minute = [c.status?.displayClock, type.detail, type.shortDetail].map(String).find((x) => /^\d+'(\s*\+\s*\d+'?)?$/.test(x))
  const clock = state === 'off' ? 'Reporté' : state === 'post' ? (/PEN/.test(name) ? 'Terminé aux tirs au but' : /AET|EXTRA/.test(name) ? 'Terminé après prolongation' : 'Terminé')
    : state === 'pre' ? '' : /SHOOTOUT|PENALT/.test(name) ? 'Tirs au but' : /HALF_?TIME/.test(name) || type.detail === 'HT' ? 'Mi-temps' : minute ?? ''
  const side = (x: any): LiveSide => ({
    name: x.team?.shortDisplayName ?? x.team?.displayName ?? '?', score: Number(x.score?.displayValue ?? x.score) || 0,
    pens: x.shootoutScore === undefined ? undefined : Number(x.shootoutScore), us: String(x.team?.id) === PSG_ESPN,
  })
  const facts = (c.details ?? []).filter((d: any) => (d.scoringPlay || d.redCard) && !d.shootout).map((d: any) => ({
    min: d.clock?.displayValue ?? '', who: last(d.participants?.[0]?.athlete?.displayName ?? '?'), us: String(d.team?.id) === PSG_ESPN,
    kind: d.redCard && !d.scoringPlay ? 'rouge' : d.ownGoal ? 'csc' : d.penaltyKick ? 'pen' : 'but',
  }))
  return { state, clock, home: side(h), away: side(a), facts }
}

export const liveMatch = async (id: string) => parseLive(await summary(id))

// --- F1 ---------------------------------------------------------------------
const F1 = 'https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard'

export interface LiveRace {
  state: LiveMatch['state']
  /** Tour en cours, si ESPN le donne */
  lap?: number
  /** Classement au moment de la lecture */
  rows: { pos: number; name: string; short: string }[]
}

/** La course (pas les essais ni les qualifs) la plus proche de l'heure prévue, à 6 h près. Tout champ absent est ignoré */
export function parseRace(j: any, start: string): LiveRace | null {
  const gap = (c: any) => Math.abs(new Date(c?.date).getTime() - new Date(start).getTime())
  const c = (j?.events ?? []).flatMap((e: any) => e?.competitions ?? [])
    .filter((x: any) => /^race$/i.test(x?.type?.abbreviation ?? '') && gap(x) < 6 * 3600e3).sort((a: any, b: any) => gap(a) - gap(b))[0]
  if (!c) return null
  const type = c.status?.type ?? {}, name = String(type.name ?? '')
  const state: LiveRace['state'] = /POSTPONED|CANCEL|ABANDON/.test(name) ? 'off' : type.state === 'in' ? 'in' : type.state === 'post' ? 'post' : 'pre'
  const lap = Number(c.status?.period)
  return {
    state, lap: state === 'in' && lap > 0 ? lap : undefined,
    rows: (c.competitors ?? []).filter((x: any) => Number(x?.order) > 0 && x.athlete).map((x: any) => {
      const full = String(x.athlete.displayName ?? x.athlete.fullName ?? x.athlete.shortName ?? '?')
      return { pos: Number(x.order), name: full, short: last(full) }
    }).sort((a: { pos: number }, b: { pos: number }) => a.pos - b.pos),
  }
}

export const liveRace = async (start: string) => parseRace(await get(`${F1}?dates=${new Date(start).toISOString().slice(0, 10).replaceAll('-', '')}`), start)
