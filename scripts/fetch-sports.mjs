// Récupère les calendriers sportifs et écrit public/data/sports.json.
// Lancé chaque jour par .github/workflows/deploy.yml. Chaque source est isolée :
// si l'une échoue, les autres sont quand même publiées.
import { readFile, writeFile } from 'node:fs/promises'

const out = new URL('../public/data/sports.json', import.meta.url)

async function json(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': 'mon-calendrier (appli perso)', ...headers } })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json()
}

/** F1 — API Jolpica (successeur gratuit d'Ergast) */
async function f1() {
  const base = 'https://api.jolpi.ca/ergast/f1/current'
  const [{ MRData: s }, { MRData: r }] = await Promise.all([json(`${base}.json`), json(`${base}/results/1.json?limit=100`)])
  const winners = Object.fromEntries(
    r.RaceTable.Races.map((x) => [x.round, `P1 ${x.Results[0].Driver.familyName}`]),
  )
  return s.RaceTable.Races.map((x) => ({
    id: `f1-${x.season}-${x.round}`,
    section: 'moto',
    title: `GP ${x.raceName.replace(' Grand Prix', '')}`,
    start: `${x.date}T${x.time ?? '12:00:00Z'}`,
    competition: 'F1',
    tag: 'F1',
    result: winners[x.round],
  }))
}

/** PSG — football-data.org si une clé est fournie (secret FOOTBALL_DATA_KEY), sinon TheSportsDB sans clé */
export const PSG_FD = 524 // id du PSG sur football-data.org
export const PSG_TSDB = 133714 // id du PSG sur TheSportsDB

export function parseFootballData(j) {
  return (j.matches ?? []).map((m) => {
    const ft = m.score?.fullTime ?? {}
    return {
      id: `fd-${m.id}`,
      section: 'foot',
      title: `${m.homeTeam?.shortName ?? m.homeTeam?.name} – ${m.awayTeam?.shortName ?? m.awayTeam?.name}`,
      start: m.utcDate,
      competition: m.competition?.name ?? '',
      result: m.status === 'FINISHED' && ft.home != null ? `${ft.home}–${ft.away}` : undefined,
    }
  })
}

export function parseTheSportsDb(list) {
  return (list ?? []).map((e) => ({
    id: `tsdb-${e.idEvent}`,
    section: 'foot',
    title: `${e.strHomeTeam} – ${e.strAwayTeam}`,
    start: e.strTimestamp ? `${e.strTimestamp.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(e.strTimestamp) ? '' : 'Z'}` : `${e.dateEvent}T${e.strTime ?? '20:00:00'}Z`,
    competition: e.strLeague ?? '',
    result: e.intHomeScore != null && e.intHomeScore !== '' ? `${e.intHomeScore}–${e.intAwayScore}` : undefined,
  }))
}

async function psg() {
  const key = process.env.FOOTBALL_DATA_KEY
  if (key) {
    const d = (n) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10)
    return parseFootballData(await json(`https://api.football-data.org/v4/teams/${PSG_FD}/matches?dateFrom=${d(-60)}&dateTo=${d(120)}`, { 'X-Auth-Token': key }))
  }
  const base = 'https://www.thesportsdb.com/api/v1/json/123'
  const [next, last] = await Promise.all([json(`${base}/eventsnext.php?id=${PSG_TSDB}`), json(`${base}/eventslast.php?id=${PSG_TSDB}`)])
  return parseTheSportsDb([...(next.events ?? []), ...(last.results ?? [])])
}

/** Karmine Corp (LoL) — API publique de lolesports.com (clé partagée publiée par le site lui‑même) */
const LOLESPORTS_KEY = '0TvQnueqKa5mxJntVWt0w4LpLfEkrV1Ta8rQBb9Z'
const isKC = (t) => /karmine/i.test(t?.name ?? '') || /^KC/.test(t?.code ?? '')

export function parseLolSchedule(j) {
  return (j.data?.schedule?.events ?? [])
    .filter((e) => e.type === 'match' && e.match?.teams?.some(isKC))
    .map((e) => {
      const [a, b] = e.match.teams
      return {
        id: `lol-${e.match.id}`,
        section: 'esport',
        title: `${a.name} – ${b.name}`,
        start: e.startTime,
        competition: [e.league?.name, e.blockName].filter(Boolean).join(' · '),
        tag: 'LoL',
        result: e.state === 'completed' ? `${a.result?.gameWins ?? 0}–${b.result?.gameWins ?? 0}` : undefined,
      }
    })
}

async function karmineLol() {
  const url = 'https://esports-api.lolesports.com/persisted/gw/getSchedule?hl=fr-FR'
  const first = await json(url, { 'x-api-key': LOLESPORTS_KEY })
  // Une page = ~80 matchs toutes ligues confondues ; on remonte 2 pages pour avoir des résultats récents.
  const older = first.data?.schedule?.pages?.older
  const prev = older ? await json(`${url}&pageToken=${encodeURIComponent(older)}`, { 'x-api-key': LOLESPORTS_KEY }).catch(() => null) : null
  const all = [...parseLolSchedule(first), ...(prev ? parseLolSchedule(prev) : [])]
  return [...new Map(all.map((e) => [e.id, e])).values()]
}

// À brancher plus tard (à vérifier) :
//  - Karmine Corp GC (Valorant Game Changers) et Gentlemates : pas d'API gratuite fiable trouvée (Liquipedia/vlr.gg = scraping)
//  - MotoGP : pas d'API officielle gratuite connue
const sources = { f1, psg, karmineLol }
// Préfixe des ids de chaque source : si une source échoue, on garde ses anciens événements.
const PREFIX = { f1: ['f1-'], psg: ['fd-', 'tsdb-'], karmineLol: ['lol-'] }


if (process.argv[1]?.endsWith('fetch-sports.mjs')) await run()

async function run() {
const prev = await readFile(out, 'utf8').then((t) => JSON.parse(t).events ?? []).catch(() => [])
const events = []
for (const [name, fn] of Object.entries(sources)) {
  try {
    const list = await fn()
    events.push(...list)
    console.log(`✓ ${name}: ${list.length}`)
  } catch (e) {
    const kept = prev.filter((ev) => PREFIX[name]?.some((p) => ev.id.startsWith(p)))
    events.push(...kept)
    console.warn(`✗ ${name}: ${e.message} (${kept.length} anciens gardés)`)
  }
}

await writeFile(out, JSON.stringify({ updatedAt: new Date().toISOString(), events }, null, 2))
}
