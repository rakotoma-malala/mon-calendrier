// ---------------------------------------------------------------------------
// Écoutes : ListenBrainz (gratuit, sans clé), lu directement par le téléphone. Seul le pseudo est envoyé.
// ListenBrainz recopie lui-même Last.fm, dont la lecture est payante depuis décembre 2026. Une période (sept jours, ou un mois) se lit écoute par écoute, puis on n'en garde que les totaux.
// ---------------------------------------------------------------------------
import { addDays, dayKey, keyToDate } from './dates'
import type { MusicAccount } from './types'

/** Une écoute ; `at` en secondes */
export interface Play { at: number; artist: string; title: string }
/** Totaux d'une période, du plus écouté au moins écouté ; `at` = moment de la lecture (ms) */
export interface Tops { at: number; plays: number; artists: [name: string, count: number][]; tracks: [title: string, artist: string, count: number][]; /** Dernières écoutes, la plus récente d'abord */ last?: Play[] }

/** Les sept derniers jours ; les autres périodes sont des mois, « 2026-12 » */
export const WEEK = '7j'
/** Totaux gardés par mois : assez pour refaire l'année sans remplir le téléphone */
const KEEP_ARTISTS = 300, KEEP_TRACKS = 150, LAST = 5
/** Une app peut envoyer une écoute jusqu'à deux semaines après, et la copie depuis Last.fm prend quelques heures : le mois fini n'est définitif qu'ensuite */
const LATE = 15

export class MusicError extends Error {}
const SAY: Record<number, string> = {
  404: 'Aucun compte ListenBrainz à ce nom. Vérifie ton pseudo.',
  429: 'ListenBrainz demande une pause. Réessaie dans une minute.',
}
/** Réponse HTTP de ListenBrainz → ce qu'on dit à l'écran */
export const musicError = (status = 0) => new MusicError(SAY[status] ?? 'ListenBrainz ne répond pas. Réessaie dans un instant.')

const text = (v: any): string => (typeof v === 'string' ? v.trim() : '')

/** Une page d'écoutes, la plus récente d'abord. `end` = heure de la plus ancienne ligne, pour demander la suite ; `since` = jour de la toute première écoute du compte, vide s'il n'y en a aucune */
export function parsePlays(j: any): { plays: Play[]; end?: number; since: string } {
  const r = j?.payload
  if (!Array.isArray(r?.listens)) throw musicError()
  const rows: Play[] = r.listens.map((l: any) => ({ at: Number(l?.listened_at), artist: text(l?.track_metadata?.artist_name), title: text(l?.track_metadata?.track_name) })).filter((p: Play) => p.at > 0)
  const end = rows.length ? Math.min(...rows.map((p) => p.at)) : undefined, first = Number(r.oldest_listen_ts) || end // compteur du site parfois en retard d'une écoute
  return { plays: rows.filter((p) => p.artist && p.title), end, since: first ? dayKey(new Date(first * 1000)) : '' }
}

const byCount = <T extends unknown[]>(m: Map<string, T>) => [...m.values()].sort((a, b) => (b.at(-1) as number) - (a.at(-1) as number))
/** Additionne des lignes [nom, …, nombre] ; « PLK » et « plk » sont la même personne */
function add<T extends unknown[]>(rows: T[]): T[] {
  const m = new Map<string, T>()
  for (const row of rows) {
    const k = row.slice(0, -1).join('\n').toLowerCase(), had = m.get(k)
    m.set(k, had ? [...had.slice(0, -1), (had.at(-1) as number) + (row.at(-1) as number)] as T : row)
  }
  return byCount(m)
}

export function topsOf(plays: Play[], at: number): Tops {
  const recent = [...plays].sort((a, b) => b.at - a.at)
  return {
    at, plays: plays.length,
    artists: add(recent.map((p): [string, number] => [p.artist, 1])).slice(0, KEEP_ARTISTS),
    tracks: add(recent.map((p): [string, string, number] => [p.title, p.artist, 1])).slice(0, KEEP_TRACKS),
    last: recent.slice(0, LAST),
  }
}
/** Plusieurs mois ensemble (l'année) ; l'heure est celle de la dernière lecture */
export function mergeTops(all: Tops[]): Tops | undefined {
  if (all.length < 2) return all[0]
  return { at: Math.max(...all.map((t) => t.at)), plays: all.reduce((n, t) => n + t.plays, 0), artists: add(all.flatMap((t) => t.artists)), tracks: add(all.flatMap((t) => t.tracks)) }
}

/** Début et fin (exclue) d'une période, à l'heure du téléphone */
export function bounds(period: string, now: Date): [from: Date, to: Date] {
  if (period === WEEK) return [keyToDate(dayKey(addDays(now, -6))), now]
  const [y, m] = period.split('-').map(Number)
  return [new Date(y, m - 1, 1), new Date(y, m, 1)]
}
/** Faut-il relire ? Un mois fini depuis deux semaines ne bouge plus */
export function isDue(period: string, had: Tops | undefined, now: Date, fresh = 30 * 60e3) {
  if (!had) return true
  if (period !== WEEK && had.at >= addDays(bounds(period, now)[1], LATE).getTime()) return false
  return now.getTime() - had.at >= fresh
}
/** Périodes qui peuvent avoir des écoutes : ni avant la première (absente = pas encore su, vide = aucune), ni dans le futur */
export function usefulPeriods(periods: string[], since: string | undefined, today: string) {
  const last = today.slice(0, 7), first = since === '' ? last : since?.slice(0, 7) ?? ''
  return periods.filter((p) => p === WEEK || (p >= first && p <= last))
}
/** « 1 240 écoutes » */
export const listens = (n: number) => `${n.toLocaleString('fr-FR')}\u00a0écoute${n > 1 ? 's' : ''}`
export const monthsOf = (year: number) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)

async function ask(user: string, more: Record<string, number>) {
  const q = new URLSearchParams(Object.entries(more).map(([k, v]) => [k, String(v)]))
  const r = await fetch(`https://api.listenbrainz.org/1/user/${encodeURIComponent(user)}/listens?${q}`).catch(() => { throw musicError() })
  if (!r.ok) throw musicError(r.status)
  return parsePlays(await r.json().catch(() => null))
}

/** Vérifie que le compte existe, et le rend tel qu'on le garde */
export async function connect(user: string): Promise<MusicAccount> {
  const name = user.trim().replace(/^@/, '')
  await ask(name, { count: 1 })
  return { user: name }
}

const PAGE = 200, MAX_PAGES = 40
export async function readTops(acc: MusicAccount, period: string, now: Date): Promise<{ tops: Tops; since: string }> {
  const [from, to] = bounds(period, now).map((d) => Math.floor(d.getTime() / 1000)), seen = new Map<string, Play>()
  let before = to, since = ''
  for (let page = 0; page < MAX_PAGES; page++) {
    const r = await ask(acc.user, { max_ts: before, count: PAGE })
    // Deux pages se recouvrent d'une seconde (deux écoutes peuvent avoir la même heure) : une ligne ne compte qu'une fois
    for (const p of r.plays) if (p.at >= from && p.at < to) seen.set(`${p.at}\n${p.artist}\n${p.title}`, p)
    since = r.since || since
    if (r.end === undefined || r.end < from) break
    before = r.end + 1 < before ? r.end + 1 : r.end
  }
  const tops = topsOf([...seen.values()], now.getTime())
  return { tops: period === WEEK ? tops : { ...tops, last: undefined }, since }
}
