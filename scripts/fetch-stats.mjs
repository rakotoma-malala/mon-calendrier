// Classements et stats : F1 (Jolpica), MotoGP (Pulselive), foot (ESPN), actus PSG (Google Actualités).
// Sortie : public/data/stats.json. Une section qui échoue garde sa version déjà en ligne.
import { psgGames, psgScheduleUrl, psgYears } from './lib/espnPsg.mjs'
import { writeFile } from 'node:fs/promises'
import { loadPrevious } from './lib/previous.mjs'
import { runSources } from './lib/sources.mjs'

const out = new URL('../public/data/stats.json', import.meta.url)
const UA = { 'User-Agent': 'mon-calendrier (appli perso, 1 lecture par jour)' }
const DEBUG = !!process.env.STATS_DEBUG
async function get(url, text = false) {
  const r = await fetch(url, { headers: UA })
  if (!r.ok) throw new Error(`${r.status} ${url} ${DEBUG ? (await r.text()).slice(0, 300) : ''}`)
  return text ? r.text() : r.json()
}
const dbg = (label, v) => DEBUG && console.log(`  [debug ${label}] ${JSON.stringify(v).slice(0, 1500)}`)

/* Contrat avec l'app (src/types.ts) : chaque ligne produite passe par l'une de ces fonctions, vérifiées par
   `tsc -p tsconfig.scripts.json` — un champ renommé ou oublié casse la vérification, pas l'écran. */
/** @typedef {import('../src/types.ts').StatRow} StatRow */
/** @typedef {import('../src/types.ts').StatTableRow} StatTableRow */
/** @typedef {import('../src/types.ts').CupTie} CupTie */
/** @param {StatRow} r */ const row = (r) => r
/** @param {StatTableRow} r */ const tableRow = (r) => r
/** @param {CupTie} t */ const tie = (t) => t

/* ---------- F1 ---------- */
/** @returns {Promise<import('../src/types.ts').StatsFile['f1']>} */
async function f1() {
  const base = 'https://api.jolpi.ca/ergast/f1/current'
  const [d, c] = await Promise.all([get(`${base}/driverStandings.json`), get(`${base}/constructorStandings.json`)])
  const ds = d.MRData.StandingsTable.StandingsLists[0], cs = c.MRData.StandingsTable.StandingsLists[0]
  const name = (x) => `${x.givenName} ${x.familyName}`
  // Avant la 1re course, pas de classement : la liste des pilotes suffit pour les pronos
  const grid = ds?.DriverStandings?.map((x) => name(x.Driver)) ?? await get(`${base}/drivers.json`).then((j) => j.MRData.DriverTable.Drivers.map(name), () => undefined)
  return {
    season: ds?.season, round: ds?.round,
    drivers: (ds?.DriverStandings ?? []).map((x) => row({ pos: +x.position, name: name(x.Driver), team: x.Constructors?.[0]?.name, pts: +x.points, wins: +x.wins })),
    teams: (cs?.ConstructorStandings ?? []).map((x) => row({ pos: +x.position, name: x.Constructor.name, pts: +x.points, wins: +x.wins })),
    grid,
  }
}

/* ---------- MotoGP ---------- */
/** @returns {Promise<import('../src/types.ts').StatsFile['motogp']>} */
async function motogp() {
  const base = 'https://api.motogp.pulselive.com/motogp/v1/results'
  const v2 = 'https://api.motogp.pulselive.com/motogp/v2/results/world-standings'
  const seasons = (await get(`${base}/seasons`)).sort((a, b) => b.year - a.year)
  // Saison en cours, ou la précédente si la nouvelle n'a pas encore de résultats (hiver)
  for (const season of seasons.filter((s) => s.year <= new Date().getUTCFullYear() + 1).slice(0, 2)) {
    const cats = await get(`${base}/categories?seasonUuid=${season.id}`)
    const cat = cats.find((c) => /^motogp/i.test(c.name))
    if (!cat) continue
    // Map et pas objet : `obj.constructor` tomberait sur Object.prototype.constructor si l'API ne répond pas
    /** @type {Map<string, any[]>} */
    const types = new Map()
    for (const t of ['rider', 'team', 'constructor']) {
      try {
        const j = await get(`${v2}?season=${season.id}&category=${cat.id}&type=${t}`)
        const list = j.classification?.[t] ?? []
        dbg(`motogp ${season.year} ${t}`, list[0])
        types.set(t, list)
      } catch (e) { dbg(`motogp ${t}`, e.message) }
    }
    if (!types.get('rider')?.length) continue
    const name = (x) => x.rider?.full_name ?? x.rider?.name ?? x.name ?? x.full_name
    return {
      season: season.year,
      riders: types.get('rider').map((x, i) => row({ pos: x.position ?? i + 1, name: name(x), team: x.team_name, bike: x.constructor?.name, pts: x.points, wins: x.race_wins })),
      teams: (types.get('team') ?? []).map((x, i) => row({ pos: x.position ?? i + 1, name: typeof x.team === 'string' ? x.team : x.team?.name, pts: x.points })),
      constructors: (types.get('constructor') ?? []).map((x, i) => row({ pos: x.position ?? i + 1, name: x.constructor?.name, pts: x.points })),
    }
  }
  throw new Error('classement MotoGP introuvable')
}

/* ---------- Foot (ESPN) ---------- */
const ESPN = 'https://site.api.espn.com/apis'
async function table(league) {
  const j = await get(`${ESPN}/v2/sports/soccer/${league}/standings`)
  const groups = j.children ?? [j]
  dbg(`${league} standings`, { names: groups.map((g) => g.name), entry: groups[0]?.standings?.entries?.[0] })
  const entries = groups.flatMap((g) => g.standings?.entries ?? [])
  return entries.map((e) => {
    const s = Object.fromEntries((e.stats ?? []).map((x) => [x.name ?? x.type, x.value]))
    return tableRow({
      pos: s.rank ?? 0, team: e.team?.shortDisplayName ?? e.team?.displayName, abbr: e.team?.abbreviation, logo: e.team?.logos?.[0]?.href,
      j: s.gamesPlayed, g: s.wins, n: s.ties, p: s.losses, bp: s.pointsFor, bc: s.pointsAgainst, diff: s.pointDifferential, pts: s.points,
      note: e.note?.description,
    })
  }).sort((a, b) => a.pos - b.pos)
}

async function scoreboard(league, from, to) {
  // ESPN : une requête par mois (format AAAAMM ; les périodes « du … au … » sont refusées)
  const ev = []
  for (let d = new Date(from); d <= to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const ym = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    const j = await get(`${ESPN}/site/v2/sports/soccer/${league}/scoreboard?dates=${ym}`).catch((e) => (dbg(`${league} ${ym}`, e.message), {}))
    ev.push(...(j.events ?? []))
  }
  dbg(`${league} scoreboard`, { n: ev.length, slugs: [...new Set(ev.map((e) => e.season?.slug))], notes: [...new Set(ev.map((e) => e.competitions?.[0]?.notes?.[0]?.headline))].slice(0, 20), type: ev[0]?.competitions?.[0]?.type, leg: ev[0]?.competitions?.[0]?.leg, series: ev[0]?.competitions?.[0]?.series })
  return mapEvents(ev)
}

/** Matchs ESPN → { date, round, note, done, home, away, hs, as, hw, aw } */
export function mapEvents(ev) {
  return ev.map((e) => {
    const c = e.competitions?.[0] ?? {}
    const [h, a] = [c.competitors?.find((x) => x.homeAway === 'home'), c.competitors?.find((x) => x.homeAway === 'away')]
    return {
      date: e.date, round: e.season?.slug ?? '', note: c.notes?.[0]?.headline ?? '', done: e.status?.type?.completed ?? false,
      home: h?.team?.displayName, away: a?.team?.displayName,
      hs: h?.score, as: a?.score, hw: h?.winner, aw: a?.winner, 
    }
  })
}

// Phases à élimination directe (slugs ESPN), dans l'ordre
const ROUNDS = {
  'seventh-round': '7e tour', 'eighth-round': '8e tour', 'knockout-round-playoffs': 'Barrages',
  'round-of-64': '32es de finale', 'round-of-32': '16es de finale', 'round-of-16': '8es de finale',
  quarterfinals: 'Quarts de finale', semifinals: 'Demi-finales', final: 'Finale',
}
export function bracket(matches, labelOf) {
  const rounds = new Map()
  for (const m of matches) {
    const label = labelOf(m)
    if (!label) continue
    if (!rounds.has(label)) rounds.set(label, [])
    rounds.get(label).push(m)
  }
  const order = Object.values(ROUNDS)
  return [...rounds.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([name, list]) => ({ name, ties: pairUp(list) }))
}
// Matchs aller/retour : on regroupe par paire d'équipes, avec score cumulé
export function pairUp(list) {
  const ties = new Map()
  for (const m of list.sort((a, b) => a.date.localeCompare(b.date))) {
    const k = [m.home, m.away].sort().join('|')
    if (!ties.has(k)) ties.set(k, { a: m.home, b: m.away, legs: [] })
    ties.get(k).legs.push(m)
  }
  return [...ties.values()].map((t) => {
    const played = t.legs.filter((l) => l.done)
    const goals = (team) => played.reduce((s, l) => s + Number(l.home === team ? l.hs : l.as) || s, 0)
    const last = t.legs[t.legs.length - 1]
    const adv = last.note.match(/^(?:2nd Leg - )?(.+?) (?:advance|win)/)?.[1]
    const winner = adv ? [t.a, t.b].find((x) => adv.includes(x) || x.includes(adv)) ?? adv : last.done && t.legs.length === 1 ? (last.hw ? last.home : last.aw ? last.away : null) : null
    const pens = last.note.match(/(\d+-\d+) on penalties/)?.[1]
    return tie({ a: t.a, b: t.b, sa: played.length ? goals(t.a) : null, sb: played.length ? goals(t.b) : null, winner, date: t.legs[0].date, legs: t.legs.length, pens })
  })
}
export const roundLabel = (m) => ROUNDS[m.round] ?? null

/** @returns {Promise<import('../src/types.ts').StatsFile['foot']>} */
async function foot() {
  const now = new Date()
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1 // saison qui commence en juillet
  const to = new Date(Date.UTC(y + 1, 5, 30))
  const res = {}
  const step = async (k, fn) => { try { res[k] = await fn() } catch (e) { console.warn(`  foot ${k} : ${e.message}`) } }
  await step('ligue1', () => table('fra.1'))
  await step('ldc', () => table('uefa.champions'))
  await step('ldcTree', async () => bracket((await scoreboard('uefa.champions', new Date(Date.UTC(y + 1, 0, 15)), to)), roundLabel))
  await step('cdf', async () => bracket(await scoreboard('fra.coupe_de_france', new Date(Date.UTC(y, 10, 1)), to), (m) => (/seventh|eighth/.test(m.round) ? null : roundLabel(m))))
  await step('psg', async () => {
    const now = new Date(), season = now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0)
    // La saison passée ne sert qu'au bilan de l'année : sans elle, pas de bilan plutôt qu'un bilan faux
    const [past, next, last] = await Promise.all([get(psgScheduleUrl(false)), get(psgScheduleUrl(true)).catch(() => ({})), get(psgScheduleUrl(false, season - 1)).catch(() => null)])
    const games = psgGames(past.events).filter((g) => g.done && g.gf !== undefined && !Number.isNaN(g.gf))
      .map((g) => ({ date: g.date, comp: g.comp, opp: g.opp, home: g.atHome, gf: g.gf, ga: g.ga, done: true }))
      .sort((a, b) => b.date.localeCompare(a.date))
    const r = (g) => (g.gf > g.ga ? 'V' : g.gf < g.ga ? 'D' : 'N')
    const n = games.length
    return {
      years: last ? psgYears(psgGames([...(last.events ?? []), ...(past.events ?? [])]), season) : undefined,
      form: games.slice(0, 5).map((g) => ({ ...g, r: r(g) })),
      stats: {
        joues: n, v: games.filter((g) => r(g) === 'V').length, n: games.filter((g) => r(g) === 'N').length, d: games.filter((g) => r(g) === 'D').length,
        bp: games.reduce((s, g) => s + g.gf, 0), bc: games.reduce((s, g) => s + g.ga, 0),
        cleanSheets: games.filter((g) => g.ga === 0).length,
        domicile: games.filter((g) => g.home).length, exterieur: games.filter((g) => !g.home).length,
      },
      nextCount: (next.events ?? []).length,
    }
  })
  await step('buteurs', async () => {
    const j = await get(`${ESPN}/site/v2/sports/soccer/fra.1/statistics`)
    dbg('l1 statistics', j.stats?.[0] ?? Object.keys(j))
    const goals = (j.stats ?? []).find((s) => /goal/i.test(s.name ?? ''))
    return (goals?.leaders ?? []).slice(0, 10).map((l) => ({ name: l.athlete?.displayName, team: l.athlete?.team?.shortDisplayName ?? l.team?.shortDisplayName ?? l.athlete?.teams?.[0]?.shortDisplayName, v: l.value ?? l.displayValue }))
  })
  return res
}

/* ---------- Actus PSG (Google Actualités, en français) ---------- */
/** @returns {Promise<import('../src/types.ts').StatsFile['news']>} */
async function news() {
  const xml = await get('https://news.google.com/rss/search?q=PSG+when:3d&hl=fr&gl=FR&ceid=FR:fr', true)
  const dec = (t) => t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const tag = (n) => dec(m[1].match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`))?.[1] ?? '')
    const source = tag('source')
    return { title: tag('title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), ''), link: tag('link'), source, date: Date.parse(tag('pubDate')) }
  }).filter((n) => !Number.isNaN(n.date)).map((n) => ({ ...n, date: new Date(n.date).toISOString() }))
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15)
}

/* ---------- Assemblage ---------- */
export const SECTIONS = [{ name: 'f1', read: f1 }, { name: 'motogp', read: motogp }, { name: 'foot', read: foot }, { name: 'news', read: news }]

if (process.argv[1]?.endsWith('fetch-stats.mjs')) await run()

async function run() {
const prev = await loadPrevious('stats.json', {})
/** @type {import('../src/types.ts').StatsFile} */
const data = { updatedAt: new Date().toISOString(), ...(await runSources(SECTIONS, (s) => prev[s.name])) }
// Foot : chaque partie (classement, arbre…) peut échouer seule → on complète avec l'ancienne
for (const kk of Object.keys(prev.foot ?? {})) if (data.foot) data.foot[kk] ??= prev.foot[kk]
const short = (v) => JSON.stringify(v)?.slice(0, 300)
console.log(`  F1 : ${data.f1?.drivers?.length} pilotes, ${data.f1?.teams?.length} écuries · 1er ${short(data.f1?.drivers?.[0])}`)
console.log(`  MotoGP ${data.motogp?.season} : ${data.motogp?.riders?.length} pilotes, ${data.motogp?.teams?.length} équipes, ${data.motogp?.constructors?.length} constructeurs · ${short([data.motogp?.riders?.[0], data.motogp?.teams?.[0], data.motogp?.constructors?.[0]])}`)
console.log(`  L1 : ${data.foot?.ligue1?.length} · 1er ${short(data.foot?.ligue1?.[0])}`)
console.log(`  LDC : ${data.foot?.ldc?.length} · arbre ${short(data.foot?.ldcTree?.map((r) => `${r.name}:${r.ties.length}`))}`)
console.log(`  CDF : ${short(data.foot?.cdf?.map((r) => `${r.name}:${r.ties.length}`))}`)
for (const r of data.foot?.cdf ?? []) console.log(`    ${r.name} · ${short(r.ties.slice(0, 2))}`)
console.log(`  PSG : forme ${short(data.foot?.psg?.form?.map((f) => f.r))} stats ${short(data.foot?.psg?.stats)}`)
console.log(`  Buteurs : ${short(data.foot?.buteurs?.slice(0, 2))}`)
console.log(`  Actus : ${data.news?.length} · ${short(data.news?.[0])}`)
await writeFile(out, JSON.stringify(data))
}
