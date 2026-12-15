// Classements et stats : F1 (Jolpica), MotoGP (Pulselive), foot (ESPN), actus PSG (Google Actualités).
// Sortie : public/data/stats.json. Une section qui échoue garde sa version déjà en ligne.
import { readFile, writeFile } from 'node:fs/promises'

const out = new URL('../public/data/stats.json', import.meta.url)
const UA = { 'User-Agent': 'mon-calendrier (appli perso, 1 lecture par jour)' }
const DEBUG = !!process.env.STATS_DEBUG
async function get(url, text = false) {
  const r = await fetch(url, { headers: UA })
  if (!r.ok) throw new Error(`${r.status} ${url} ${DEBUG ? (await r.text()).slice(0, 300) : ''}`)
  return text ? r.text() : r.json()
}
const dbg = (label, v) => DEBUG && console.log(`  [debug ${label}] ${JSON.stringify(v).slice(0, 1500)}`)

/* ---------- F1 ---------- */
async function f1() {
  const base = 'https://api.jolpi.ca/ergast/f1/current'
  const [d, c] = await Promise.all([get(`${base}/driverStandings.json`), get(`${base}/constructorStandings.json`)])
  const ds = d.MRData.StandingsTable.StandingsLists[0], cs = c.MRData.StandingsTable.StandingsLists[0]
  return {
    season: ds?.season, round: ds?.round,
    drivers: (ds?.DriverStandings ?? []).map((x) => ({ pos: +x.position, name: `${x.Driver.givenName} ${x.Driver.familyName}`, team: x.Constructors?.[0]?.name, pts: +x.points, wins: +x.wins })),
    teams: (cs?.ConstructorStandings ?? []).map((x) => ({ pos: +x.position, name: x.Constructor.name, pts: +x.points, wins: +x.wins })),
  }
}

/* ---------- MotoGP ---------- */
async function motogp() {
  const base = 'https://api.motogp.pulselive.com/motogp/v1/results'
  const seasons = await get(`${base}/seasons`)
  const season = seasons.find((s) => s.current) ?? seasons.sort((a, b) => b.year - a.year)[0]
  const cats = await get(`${base}/categories?seasonUuid=${season.id}`)
  const cat = cats.find((c) => /^motogp/i.test(c.name))
  // L'ancienne adresse répond 410 : on essaie les variantes connues de l'API.
  let st
  for (const u of [
    `https://api.motogp.pulselive.com/motogp/v2/results/standings?seasonUuid=${season.id}&categoryUuid=${cat.id}`,
    `https://api.pulselive.motogp.com/motogp/v1/results/standings?seasonUuid=${season.id}&categoryUuid=${cat.id}`,
    `https://api.pulselive.motogp.com/motogp/v2/results/standings?seasonUuid=${season.id}&categoryUuid=${cat.id}`,
    `${base}/world-standings?seasonUuid=${season.id}&categoryUuid=${cat.id}`,
  ]) {
    try { st = await get(u); dbg('motogp ok', { u, keys: Object.keys(st), first: (st.classification ?? st)[0] }); break } catch (e) { dbg('motogp ko', e.message) }
  }
  if (!st && DEBUG) {
    const ev = await get(`https://api.motogp.pulselive.com/motogp/v1/results/events?seasonUuid=${season.id}&isFinished=true`).catch((e) => (dbg('mgp events', e.message), []))
    dbg('mgp events', { n: ev.length, first: ev[0] && { id: ev[0].id, name: ev[0].name } })
    if (ev[0]) {
      const ss = await get(`https://api.motogp.pulselive.com/motogp/v1/results/sessions?eventUuid=${ev[ev.length - 1].id}&categoryUuid=${cat.id}`).catch((e) => (dbg('mgp sessions', e.message), []))
      dbg('mgp sessions', ss.map?.((x) => [x.id, x.type, x.number]))
      const rac = ss.find?.((x) => x.type === 'RAC')
      if (rac) { const c = await get(`https://api.motogp.pulselive.com/motogp/v1/results/session/${rac.id}/classification?test=false`).catch((e) => ({ err: e.message })); dbg('mgp classif', c.err ?? { keys: Object.keys(c), first: c.classification?.[0] }) }
    }
  }
  if (!st) throw new Error('aucune adresse de classement MotoGP ne répond')
  dbg('motogp standings', st.classification?.[0])
  const riders = (st.classification ?? []).map((x) => ({
    pos: x.position, name: x.rider?.full_name, team: x.team?.name, bike: x.constructor?.name, pts: x.points,
  }))
  // Classement équipes : somme des points des pilotes de l'équipe
  const sum = (key) => Object.entries(riders.reduce((m, r) => (r[key] ? ((m[r[key]] = (m[r[key]] ?? 0) + (r.pts ?? 0)), m) : m), {}))
    .sort((a, b) => b[1] - a[1]).map(([name, pts], i) => ({ pos: i + 1, name, pts }))
  // Constructeurs : endpoint dédié si disponible, sinon on l'omet (le calcul officiel ne retient que le meilleur pilote par course)
  let bikes = null
  for (const t of ['constructor', 'constructors']) {
    try {
      const c = await get(`${base}/standings?seasonUuid=${season.id}&categoryUuid=${cat.id}&type=${t}`)
      dbg(`motogp ${t}`, c.classification?.[0])
      if (c.classification?.[0]?.constructor && !c.classification[0].rider) {
        bikes = c.classification.map((x) => ({ pos: x.position, name: x.constructor.name, pts: x.points }))
        break
      }
    } catch (e) { dbg(`motogp ${t} err`, e.message) }
  }
  return { season: season.year, riders, teams: sum('team'), constructors: bikes }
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
    return {
      pos: s.rank ?? 0, team: e.team?.shortDisplayName ?? e.team?.displayName, abbr: e.team?.abbreviation, logo: e.team?.logos?.[0]?.href,
      j: s.gamesPlayed, g: s.wins, n: s.ties, p: s.losses, bp: s.pointsFor, bc: s.pointsAgainst, diff: s.pointDifferential, pts: s.points,
      note: e.note?.description,
    }
  }).sort((a, b) => a.pos - b.pos)
}

const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '')
async function scoreboard(league, from, to) {
  // ESPN refuse les longues périodes : on demande mois par mois
  const ev = []
  for (let d = new Date(from); d < to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const end = new Date(Math.min(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0), to.getTime()))
    const j = await get(`${ESPN}/site/v2/sports/soccer/${league}/scoreboard?dates=${ymd(d)}-${ymd(end)}&limit=200`).catch((e) => (dbg(`${league} mois`, e.message), {}))
    ev.push(...(j.events ?? []))
  }
  dbg(`${league} scoreboard`, { n: ev.length, slugs: [...new Set(ev.map((e) => e.season?.slug))], notes: [...new Set(ev.map((e) => e.competitions?.[0]?.notes?.[0]?.headline))].slice(0, 20), type: ev[0]?.competitions?.[0]?.type, leg: ev[0]?.competitions?.[0]?.leg, series: ev[0]?.competitions?.[0]?.series })
  return ev.map((e) => {
    const c = e.competitions?.[0] ?? {}
    const [h, a] = [c.competitors?.find((x) => x.homeAway === 'home'), c.competitors?.find((x) => x.homeAway === 'away')]
    return {
      date: e.date, round: e.season?.slug ?? '', note: c.notes?.[0]?.headline ?? '', done: e.status?.type?.completed ?? false,
      home: h?.team?.shortDisplayName ?? h?.team?.displayName, away: a?.team?.shortDisplayName ?? a?.team?.displayName,
      hs: h?.score, as: a?.score, hw: h?.winner, aw: a?.winner, pens: c.shootout ? `${h?.shootoutScore ?? ''}-${a?.shootoutScore ?? ''}` : undefined,
    }
  })
}

// Phases à élimination directe, dans l'ordre
const ROUNDS = [
  [/32|1-16|round-of-64|first|premier|1er|round-1|7e|8e tour|7th|8th/i, '32es / tours préliminaires'],
  [/playoff|knockout-round-play|barrage/i, 'Barrages'],
  [/16|1-8|huiti|round-of-16/i, '8es de finale'],
  [/quarter|1-4|quart/i, 'Quarts de finale'],
  [/semi|1-2|demi/i, 'Demi-finales'],
  [/^final|-final$|^finale/i, 'Finale'],
]
function bracket(matches, labelOf) {
  const rounds = new Map()
  for (const m of matches) {
    const label = labelOf(m)
    if (!label) continue
    if (!rounds.has(label)) rounds.set(label, [])
    rounds.get(label).push(m)
  }
  const order = ROUNDS.map((r) => r[1])
  return [...rounds.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([name, list]) => ({ name, ties: pairUp(list) }))
}
// Matchs aller/retour : on regroupe par paire d'équipes, avec score cumulé
function pairUp(list) {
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
    const winner = last.done ? (last.hw ? last.home : last.aw ? last.away : null) : null
    return { a: t.a, b: t.b, sa: played.length ? goals(t.a) : null, sb: played.length ? goals(t.b) : null, winner, date: t.legs[0].date, pens: last.pens }
  })
}
const roundLabel = (m) => {
  const s = `${m.round} ${m.note}`
  for (const [re, label] of [...ROUNDS].reverse()) if (re.test(m.round) || re.test(m.note)) return label
  return /league|group|phase/i.test(s) ? null : null
}

async function foot() {
  if (DEBUG) for (const u of ['uefa.champions/scoreboard?dates=20261209', 'uefa.champions/scoreboard?dates=20261201-20261231', 'uefa.champions/scoreboard?dates=202612', 'fra.coupe_de_france/scoreboard', 'fra.coupe_de_france/scoreboard?dates=2026', 'uefa.champions/scoreboard?dates=2026', 'uefa.champions/scoreboard?dates=20260301-20260531&limit=100']) {
    try { const j = await get(`${ESPN}/site/v2/sports/soccer/${u}`); dbg(`probe ${u}`, { n: j.events?.length, slugs: [...new Set((j.events ?? []).map((e) => e.season?.slug))], notes: [...new Set((j.events ?? []).map((e) => e.competitions?.[0]?.notes?.[0]?.headline))].slice(0, 12), cal: j.leagues?.[0]?.calendar?.slice?.(0, 3) }) } catch (e) { dbg(`probe ${u}`, e.message) }
  }
  const now = new Date()
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1 // saison qui commence en juillet
  const from = new Date(Date.UTC(y, 6, 1)), to = new Date(Date.UTC(y + 1, 5, 30))
  const res = {}
  const step = async (k, fn) => { try { res[k] = await fn() } catch (e) { console.warn(`  foot ${k} : ${e.message}`) } }
  await step('ligue1', () => table('fra.1'))
  await step('ldc', () => table('uefa.champions'))
  await step('ldcTree', async () => bracket((await scoreboard('uefa.champions', new Date(Date.UTC(y + 1, 0, 15)), to)), roundLabel))
  await step('cdf', async () => bracket(await scoreboard('fra.coupe_de_france', from, to), roundLabel))
  await step('psg', async () => {
    const [past, next] = await Promise.all([get(`${ESPN}/site/v2/sports/soccer/all/teams/160/schedule`), get(`${ESPN}/site/v2/sports/soccer/all/teams/160/schedule?fixture=true`).catch(() => ({}))])
    dbg('psg schedule', past.events?.[0]?.competitions?.[0]?.competitors?.[0])
    const games = (past.events ?? []).map((e) => {
      const c = e.competitions?.[0] ?? {}
      const us = c.competitors?.find((x) => x.team?.id === '160'), them = c.competitors?.find((x) => x.team?.id !== '160')
      const sc = (x) => Number(x?.score?.value ?? x?.score?.displayValue ?? x?.score)
      return { date: e.date, comp: e.league?.name ?? e.season?.displayName ?? '', opp: them?.team?.shortDisplayName ?? them?.team?.displayName, home: us?.homeAway === 'home', gf: sc(us), ga: sc(them), done: c.status?.type?.completed ?? e.competitions?.[0]?.status?.type?.completed }
    }).filter((g) => g.done && !Number.isNaN(g.gf)).sort((a, b) => b.date.localeCompare(a.date))
    const r = (g) => (g.gf > g.ga ? 'V' : g.gf < g.ga ? 'D' : 'N')
    const n = games.length
    return {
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
async function news() {
  const xml = await get('https://news.google.com/rss/search?q=PSG+when:3d&hl=fr&gl=FR&ceid=FR:fr', true)
  const dec = (t) => t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const tag = (n) => dec(m[1].match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`))?.[1] ?? '')
    const source = tag('source')
    return { title: tag('title').replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), ''), link: tag('link'), source, date: new Date(tag('pubDate')).toISOString() }
  })
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15)
}

/* ---------- Assemblage ---------- */
const owner = process.env.GITHUB_REPOSITORY_OWNER, repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
const prev = (owner && repo ? await get(`https://${owner}.github.io/${repo}/data/stats.json`).catch(() => null) : null)
  ?? await readFile(out, 'utf8').then(JSON.parse).catch(() => ({}))
const data = { updatedAt: new Date().toISOString() }
for (const [k, fn] of Object.entries({ f1, motogp, foot, news })) {
  try {
    data[k] = await fn()
    if (k === 'foot') for (const kk of Object.keys(prev.foot ?? {})) data.foot[kk] ??= prev.foot[kk]
    console.log(`✓ ${k}`)
  } catch (e) {
    data[k] = prev[k]
    console.warn(`✗ ${k} : ${e.message} (ancienne version gardée)`)
  }
}
const short = (v) => JSON.stringify(v)?.slice(0, 300)
console.log(`  F1 : ${data.f1?.drivers?.length} pilotes, ${data.f1?.teams?.length} écuries · 1er ${short(data.f1?.drivers?.[0])}`)
console.log(`  MotoGP : ${data.motogp?.riders?.length} pilotes, ${data.motogp?.teams?.length} équipes, constructeurs ${data.motogp?.constructors?.length ?? 'non dispo'} · 1er ${short(data.motogp?.riders?.[0])}`)
console.log(`  L1 : ${data.foot?.ligue1?.length} · 1er ${short(data.foot?.ligue1?.[0])}`)
console.log(`  LDC : ${data.foot?.ldc?.length} · arbre ${short(data.foot?.ldcTree?.map((r) => `${r.name}:${r.ties.length}`))}`)
console.log(`  CDF : ${short(data.foot?.cdf?.map((r) => `${r.name}:${r.ties.length}`))}`)
console.log(`  PSG : forme ${short(data.foot?.psg?.form?.map((f) => f.r))} stats ${short(data.foot?.psg?.stats)}`)
console.log(`  Buteurs : ${short(data.foot?.buteurs?.slice(0, 2))}`)
console.log(`  Actus : ${data.news?.length} · ${short(data.news?.[0])}`)
await writeFile(out, JSON.stringify(data))
