// Prochains épisodes des séries du catalogue : TVmaze (gratuit, sans clé, CC BY-SA), reliées aux titres français par Wikidata.
// On lit TOUT le programme à venir ici, et le téléphone y cherche ses séries : la liste de ce que tu regardes ne part nulle part.
// Sortie : public/data/episodes.json = [[titre FR, titre original|"", année|0, [[AAAA-MM-JJ, saison, épisode], …]], …]
import { writeFile } from 'node:fs/promises'
import { loadPreviousText } from './lib/previous.mjs'
import { collect, headOf, names, sparql } from './lib/wikidata.mjs'

const out = new URL('../public/data/episodes.json', import.meta.url)
const UA = 'mon-calendrier/1.0 (calendrier perso, 1 lecture par jour)'
/** Au-delà, les dates bougent trop */
const DAYS = 180

const QUERY = `SELECT ?item ?m ?l ?fr ?en ?d WHERE {
  ?item wdt:P8600 ?m; wikibase:sitelinks ?l. FILTER(?l >= 5)${names('P580')}
}`

/** Réponse Wikidata → numéro TVmaze → sa fiche (la plus connue si plusieurs) */
export function parseTitles(rows) {
  const items = collect(rows), by = new Map()
  for (const b of rows) {
    const id = Number(b.m.value), it = items.get(b.item.value)
    if (headOf(it) && (by.get(id)?.links ?? -1) < it.links) by.set(id, it)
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
    const started = Number(s.premiered?.slice(0, 4)) || 0, known = titles.get(s.id), [fr, en, year] = known ? headOf(known) : [s.name, '', 0]
    const show = shows.get(s.id) ?? { head: [fr, en, year || started], pop: known?.links ?? 0, weight: s.weight ?? 0, eps: new Map() }
    show.eps.set(`${e.season}-${e.number}`, [day, e.season, e.number])
    shows.set(s.id, show)
  }
  return [...shows.values()].sort((a, b) => b.pop - a.pop || b.weight - a.weight)
    .map(({ head, eps }) => [...head, [...eps.values()].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1] || a[2] - b[2])])
}

async function schedule() {
  const r = await fetch('https://api.tvmaze.com/schedule/full', { signal: AbortSignal.timeout(120e3), headers: { 'user-agent': UA } })
  if (!r.ok) throw new Error(`HTTP ${r.status} (TVmaze)`)
  return r.json()
}

async function main() {
  try {
    const [rows, list] = await Promise.all([sparql(QUERY), schedule()])
    const titles = parseTitles(rows), shows = parseSchedule(list, titles)
    console.log(`  ${titles.size} séries reliées, ${list.length} épisodes annoncés`)
    if (shows.length < 200) throw new Error(`trop peu de séries (${shows.length})`)
    await writeFile(out, JSON.stringify(shows))
    console.log(`✓ episodes.json : ${shows.length} séries, ${shows.reduce((n, s) => n + s[3].length, 0)} épisodes`)
  } catch (e) {
    console.warn(`✗ episodes.json non mis à jour : ${e.message}`)
    await writeFile(out, (await loadPreviousText('episodes.json')) ?? '[]')
  }
}
if (process.argv[1]?.endsWith('fetch-episodes.mjs')) await main()
