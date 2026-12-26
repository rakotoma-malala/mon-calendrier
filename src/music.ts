// ---------------------------------------------------------------------------
// Écoutes : Last.fm, lu directement par le téléphone. Seuls le pseudo et la clé sont envoyés, et seulement
// à Last.fm. Une période (sept jours, ou un mois) se lit écoute par écoute, puis on n'en garde que les totaux.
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
/** Une app peut envoyer une écoute jusqu'à deux semaines après : le mois fini n'est définitif qu'ensuite */
const LATE = 15

export class MusicError extends Error {}
const SAY: Record<number, string> = {
  6: 'Aucun compte Last.fm à ce nom. Vérifie ton pseudo.',
  10: 'Last.fm refuse cette clé. Recopie la ligne «\u00a0API key\u00a0», pas «\u00a0Shared secret\u00a0».',
  17: 'Tes écoutes récentes sont cachées. Dans les réglages de confidentialité de Last.fm, laisse-les visibles.',
  26: 'Last.fm a suspendu cette clé. Crée-en une autre.',
  29: 'Last.fm demande une pause. Réessaie dans quelques minutes.',
}
/** Réponse d'erreur de Last.fm → ce qu'on dit à l'écran */
export const musicError = (code?: unknown) => new MusicError(SAY[Number(code)] ?? 'Last.fm ne répond pas. Réessaie dans un instant.')

const text = (v: any): string => (typeof v === 'string' ? v : typeof v?.name === 'string' ? v.name : typeof v?.['#text'] === 'string' ? v['#text'] : '').trim()
const listOf = (v: any): any[] => (Array.isArray(v) ? v : v ? [v] : []) // une seule écoute : l'objet arrive sans sa liste

/** Une page d'écoutes. Le titre en cours n'a pas encore de date : il ne compte pas */
export function parsePlays(j: any): { plays: Play[]; pages: number } {
  const r = j?.recenttracks
  if (!r) throw musicError(j?.error)
  const plays = listOf(r.track).map((t) => ({ at: Number(t?.date?.uts), artist: text(t?.artist), title: text(t?.name) })).filter((p) => p.at > 0 && p.artist && p.title)
  return { plays, pages: Number(r['@attr']?.totalPages) || 0 }
}

/** Compte trouvé : pseudo tel que Last.fm l'écrit, et jour d'inscription */
export function parseUser(j: any): { user: string; since?: string } {
  const user = text(j?.user)
  if (!user) throw musicError(j?.error)
  const t = Number(j.user.registered?.unixtime ?? j.user.registered?.['#text'])
  return { user, since: t > 0 ? dayKey(new Date(t * 1000)) : undefined }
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
/** Périodes qui peuvent avoir des écoutes : ni avant l'inscription (à deux semaines près), ni dans le futur */
export function usefulPeriods(periods: string[], since: string | undefined, today: string) {
  const first = since ? dayKey(addDays(keyToDate(since), -LATE)).slice(0, 7) : '', last = today.slice(0, 7)
  return periods.filter((p) => p === WEEK || (p >= first && p <= last))
}
/** « 1 240 écoutes » */
export const listens = (n: number) => `${n.toLocaleString('fr-FR')}\u00a0écoute${n > 1 ? 's' : ''}`
export const monthsOf = (year: number) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)

async function ask(method: string, acc: Pick<MusicAccount, 'user' | 'key'>, more: Record<string, string | number> = {}) {
  const q = new URLSearchParams({ method, user: acc.user, api_key: acc.key, format: 'json', ...Object.fromEntries(Object.entries(more).map(([k, v]) => [k, String(v)])) })
  // Un refus arrive avec un code HTTP d'erreur et son explication dans la réponse : on la lit toujours
  const j = await fetch(`https://ws.audioscrobbler.com/2.0/?${q}`).then((r) => r.json()).catch(() => { throw musicError() })
  if (j?.error) throw musicError(j.error)
  return j
}

/** Vérifie le pseudo et la clé, et rend le compte à garder */
export async function connect(user: string, key: string): Promise<MusicAccount> {
  const acc = { user: user.trim().replace(/^@/, ''), key: key.trim() }
  const found = parseUser(await ask('user.getinfo', acc))
  await ask('user.getrecenttracks', { ...acc, user: found.user }, { limit: 1 }) // des écoutes cachées se disent tout de suite
  return { ...found, key: acc.key }
}

const PAGE = 200, MAX_PAGES = 40
export async function readTops(acc: MusicAccount, period: string, now: Date): Promise<Tops> {
  const [from, to] = bounds(period, now).map((d) => Math.floor(d.getTime() / 1000)), seen = new Map<string, Play>()
  for (let page = 1, pages = 1; page <= Math.min(pages, MAX_PAGES); page++) {
    const r = parsePlays(await ask('user.getrecenttracks', acc, { from, to, limit: PAGE, page }))
    // Une écoute reçue pendant la lecture décale les pages : la même ligne ne compte qu'une fois
    for (const p of r.plays) if (p.at >= from && p.at < to) seen.set(`${p.at}\n${p.artist}\n${p.title}`, p)
    pages = r.pages
  }
  const tops = topsOf([...seen.values()], now.getTime())
  return period === WEEK ? tops : { ...tops, last: undefined }
}
