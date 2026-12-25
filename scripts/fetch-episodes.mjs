// Prochains épisodes des séries du catalogue : TVmaze (gratuit, sans clé, CC BY-SA), reliées aux titres français par Wikidata.
// On lit TOUT le programme à venir ici, et le téléphone y cherche ses séries : la liste de ce que tu regardes ne part nulle part.
// Sortie : public/data/episodes.json = [[titre FR, titre original|"", année|0, [[AAAA-MM-JJ, saison, épisode], …]], …]
import { writeFile } from 'node:fs/promises'
import { loadPreviousText } from './lib/previous.mjs'

const out = new URL('../public/data/episodes.json', import.meta.url)
const UA = 'mon-calendrier/1.0 (calendrier perso, 1 lecture par jour)'
/** Au-delà, les dates bougent trop */
const DAYS = 180

const QUERY = `SELECT ?m ?l ?fr ?en (MIN(YEAR(?d)) AS ?y) WHERE {
  ?item wdt:P8600 ?m; wikibase:sitelinks ?l. FILTER(?l >= 5)
  OPTIONAL { ?item rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item wdt:P580 ?d }
} GROUP BY ?item ?m ?l ?fr ?en`

/** Réponse Wikidata → numéro TVmaze → [titre FR, titre original|"", année|0, popularité] */
export function parseTitles(rows) {
  const by = new Map()
  for (const b of rows) {
    const id = Number(b.m.value), fr = b.fr?.value, en = b.en?.value, pop = Number(b.l.value)
    if (!(fr || en) || (by.get(id)?.[3] ?? -1) >= pop) continue
    by.set(id, [fr || en, fr && en && en !== fr ? en : '', Number(b.y?.value) || 0, pop])
  }
  return by
}

const paris = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })

/** Programme complet de TVmaze → séries et leurs épisodes à venir, les plus connues d'abord (épisodes spéciaux sans numéro ignorés). Sans fiche Wikidata : nom et année de TVmaze */
export function parseSchedule(list, titles, now = new Date()) {
  const from = paris.format(now), to = paris.format(new Date(now.getTime() + DAYS * 86400e3)), shows = new Map()
  for (const e of list) {
    const s = e._embedded?.show
    if (!s?.name || !e.season || !e.number || Number.isNaN(Date.parse(e.airstamp))) continue
    const day = paris.format(new Date(e.airstamp)) // une soirée américaine tombe le lendemain ici
    if (day < from || day > to) continue
    const started = Number(s.premiered?.slice(0, 4)) || 0, [fr, en, year, pop] = titles.get(s.id) ?? [s.name, '', started, 0]
    const show = shows.get(s.id) ?? { head: [fr, en, year || started], pop, weight: s.weight ?? 0, eps: new Map() }
    show.eps.set(`${e.season}-${e.number}`, [day, e.season, e.number])
    shows.set(s.id, show)
  }
  return [...shows.values()].sort((a, b) => b.pop - a.pop || b.weight - a.weight)
    .map(({ head, eps }) => [...head, [...eps.values()].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1] || a[2] - b[2])])
}

async function json(url, init) {
  const r = await fetch(url, { signal: AbortSignal.timeout(120e3), ...init, headers: { 'user-agent': UA, ...init?.headers } })
  if (!r.ok) throw new Error(`HTTP ${r.status} (${new URL(url).host})`)
  return r.json()
}

async function main() {
  try {
    const [names, schedule] = await Promise.all([
      json('https://query.wikidata.org/sparql', { method: 'POST', headers: { accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query: QUERY }) }),
      json('https://api.tvmaze.com/schedule/full'),
    ])
    const titles = parseTitles(names.results.bindings), shows = parseSchedule(schedule, titles)
    console.log(`  ${titles.size} séries reliées, ${schedule.length} épisodes annoncés`)
    if (shows.length < 200) throw new Error(`trop peu de séries (${shows.length})`)
    await writeFile(out, JSON.stringify(shows))
    console.log(`✓ episodes.json : ${shows.length} séries, ${shows.reduce((n, s) => n + s[3].length, 0)} épisodes`)
  } catch (e) {
    console.warn(`✗ episodes.json non mis à jour : ${e.message}`)
    await writeFile(out, (await loadPreviousText('episodes.json')) ?? '[]')
  }
}
if (process.argv[1] === new URL(import.meta.url).pathname) await main()
