// Récupère les calendriers sportifs et écrit public/data/sports.json.
// Lancé chaque jour par .github/workflows/deploy.yml. Chaque source est isolée :
// si l'une échoue, les autres sont quand même publiées.
import { psgGames, psgScheduleUrl } from './lib/espnPsg.mjs'
import { gpTitle } from './lib/gpNames.mjs'
import { writeFile } from 'node:fs/promises'
import { loadPrevious } from './lib/previous.mjs'
import { keepByPrefix, runSources } from './lib/sources.mjs'

const out = new URL('../public/data/sports.json', import.meta.url)

async function json(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': 'mon-calendrier (appli perso)', ...headers } })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json()
}

/**
 * Saison finie (ou pas encore publiée) : on ajoute le calendrier de la suivante dès qu'une source l'a.
 * @param {import('../src/types.ts').SportEvent[]} races
 * @param {(year: number) => Promise<import('../src/types.ts').SportEvent[]>} read
 */
export async function withNextSeason(races, read, now = new Date()) {
  const ahead = (/** @type {import('../src/types.ts').SportEvent[]} */ l) => l.some((r) => new Date(r.start) > now)
  if (ahead(races)) return races
  for (const year of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
    const next = await read(year).catch((e) => { console.warn(`  saison ${year} : ${e.message}`); return [] })
    if (ahead(next)) return [...races.filter((r) => !next.some((n) => n.id === r.id)), ...next]
  }
  return races
}

/** F1 — API Jolpica (successeur gratuit d'Ergast) */
/** @returns {Promise<import('../src/types.ts').SportEvent[]>} */
async function f1() {
  const base = 'https://api.jolpi.ca/ergast/f1/current'
  const place = (n) => json(`${base}/results/${n}.json?limit=100`)
  const [{ MRData: s }, { MRData: r }] = await Promise.all([json(`${base}.json`), place(1)])
  // 2e et 3e : seulement pour les pronos, leur absence ne bloque pas le calendrier
  const [p2, p3] = await Promise.all([place(2), place(3)]).catch((e) => { console.warn(`  F1 podiums : ${e.message}`); return [] })
  // Jolpica publie la saison suivante tard : en attendant, le calendrier d'ESPN (mêmes ids, donc rien ne bouge ensuite)
  return withNextSeason(parseF1(s, [r, p2?.MRData, p3?.MRData]), async (year) => parseEspnF1(await json(`https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard?dates=${year}`), year))
}

/** @param {[import('../src/types.ts').SessionKind, string | undefined][]} l @returns {import('../src/types.ts').RaceSession[] | undefined} */
const sessionsOf = (l) => {
  const known = l.filter(([, at]) => at && !Number.isNaN(Date.parse(at))).map(([k, at]) => ({ k, start: new Date(/** @type {string} */ (at)).toISOString() }))
  return known.length ? known.sort((a, b) => a.start.localeCompare(b.start)) : undefined
}

/** Calendrier F1 d'une saison chez ESPN : courses et séances, sans les annulées */
export function parseEspnF1(j, year) {
  const off = (x) => /CANCEL/.test(x?.status?.type?.name ?? '')
  return (j?.events ?? []).map((e) => ({ e, at: (/** @type {string} */ k) => e.competitions?.find((c) => c.type?.abbreviation === k && !off(c)) }))
    .filter(({ e, at }) => !off(e) && at('Race')?.date)
    .sort((a, b) => Date.parse(a.at('Race').date) - Date.parse(b.at('Race').date))
    .map(({ e, at }, i) => /** @type {import('../src/types.ts').SportEvent} */ ({
      id: `f1-${year}-${i + 1}`, section: 'moto', title: gpTitle(e.name) ?? `GP ${e.name.replace(/ Grand Prix/, '')}`, start: new Date(at('Race').date).toISOString(), competition: 'F1', tag: 'F1',
      noTime: at('Race').timeValid === false || undefined,
      sessions: sessionsOf([['essais1', at('FP1')?.date], ['essais2', at('FP2')?.date], ['essais3', at('FP3')?.date], ['qualifsSprint', at('SS')?.date], ['sprint', at('SR')?.date], ['qualifs', at('Qual')?.date]]),
    }))
}

/** Calendrier + vainqueurs, 2es et 3es → courses, avec le podium quand les trois sont connus */
export function parseF1(s, places) {
  const [first, ...others] = places.map((p) => Object.fromEntries((p?.RaceTable.Races ?? []).map((x) => [x.round, x.Results[0].Driver])))
  const name = (d) => d && `${d.givenName} ${d.familyName}`
  const at = (x) => x?.time && `${x.date}T${x.time}`
  return s.RaceTable.Races.map((x) => ({
    id: `f1-${x.season}-${x.round}`,
    section: /** @type {const} */ ('moto'),
    title: gpTitle(x.raceName) ?? `GP ${x.raceName.replace(' Grand Prix', '')}`,
    start: at(x) ?? `${x.date}T12:00:00Z`,
    noTime: at(x) ? undefined : /** @type {const} */ (true),
    sessions: sessionsOf([['essais1', at(x.FirstPractice)], ['essais2', at(x.SecondPractice)], ['essais3', at(x.ThirdPractice)], ['qualifsSprint', at(x.SprintQualifying ?? x.SprintShootout)], ['sprint', at(x.Sprint)], ['qualifs', at(x.Qualifying)]]),
    competition: 'F1',
    tag: 'F1',
    result: first[x.round] && `P1 ${first[x.round].familyName}`,
    podium: [first, ...others].every((l) => l[x.round]) ? [first, ...others].map((l) => name(l[x.round])) : undefined,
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
      section: /** @type {const} */ ('foot'),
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
    section: /** @type {const} */ ('foot'),
    title: `${e.strHomeTeam} – ${e.strAwayTeam}`,
    start: e.strTimestamp ? `${e.strTimestamp.replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(e.strTimestamp) ? '' : 'Z'}` : `${e.dateEvent}T${e.strTime ?? '20:00:00'}Z`,
    competition: e.strLeague ?? '',
    result: e.intHomeScore != null && e.intHomeScore !== '' ? `${e.intHomeScore}–${e.intAwayScore}` : undefined,
  }))
}

/** Lecture minimale d'un calendrier ICS (VEVENT : UID, DTSTART, SUMMARY, LOCATION) */
export function parseIcs(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const out = []
  let cur = null
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') cur = {}
    else if (l === 'END:VEVENT') { if (cur) out.push(cur); cur = null }
    else if (cur) {
      const i = l.indexOf(':')
      if (i < 0) continue
      const [key, ...params] = l.slice(0, i).split(';')
      cur[key] = { value: l.slice(i + 1).replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' '), params }
    }
  }
  return out.map((e) => ({ uid: e.UID?.value, summary: e.SUMMARY?.value ?? '', location: e.LOCATION?.value, start: icsDate(e.DTSTART) }))
}

function icsDate(f) {
  if (!f) return undefined
  const m = f.value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/)
  if (!m) return undefined
  const [, y, mo, d, h = '12', mi = '00', se = '00', z] = m
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${se}`
  if (z) return `${iso}Z`
  // Heure locale avec TZID (Europe/Paris en pratique) : on applique le décalage de Paris à cette date.
  const tz = f.params.find((p) => p.startsWith('TZID='))?.slice(5) ?? 'Europe/Paris'
  const guess = new Date(`${iso}Z`)
  const local = new Date(guess.toLocaleString('en-US', { timeZone: tz }))
  return new Date(guess.getTime() - (local.getTime() - guess.getTime())).toISOString()
}

/** Score dans un titre ICS du type « PSG - Lyon (2-1) » ou « PSG 2 - 1 Lyon » */
export function parseFixtures(ics) {
  return parseIcs(ics).filter((e) => e.start).map((e) => {
    const score = e.summary.match(/\((\d+)\s*[-–]\s*(\d+)\)/) ?? e.summary.match(/\s(\d+)\s*[-–]\s*(\d+)\s/)
    const title = e.summary.replace(/\s*\(\d+\s*[-–]\s*\d+\)/, '').replace(/^[^\p{L}]+/u, '').trim()
    return {
      id: `fx-${e.uid ?? e.start}`,
      section: /** @type {const} */ ('foot'),
      title: title.replace(/\s+-\s+/, ' – '),
      start: e.start,
      competition: e.location ?? '',
      result: score ? `${score[1]}–${score[2]}` : undefined,
    }
  })
}

/** Calendrier ESPN du PSG (toutes compétitions) → matchs, pour compléter fixtur.es */
export function parseEspnSchedule(events) {
  const short = (n) => (/paris saint-germain/i.test(n) ? 'PSG' : n)
  return psgGames(events).map((g) => ({
    id: `espn-psg-${g.id}`,
    section: /** @type {const} */ ('foot'),
    title: `${short(g.homeName)} – ${short(g.awayName)}`,
    start: g.date,
    competition: g.comp,
    result: g.homeScore !== undefined && g.awayScore !== undefined ? `${g.homeScore}–${g.awayScore}` : undefined,
  }))
}

/** Ajoute les matchs absents de la liste (aucun match à moins de 3 h d'écart) */
export function addMissing(list, extra) {
  const near = (a, b) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 3 * 3600e3
  return [...list, ...extra.filter((x) => !list.some((y) => near(x.start, y.start)))]
}

async function psgEspn() {
  const j = await json(psgScheduleUrl(true))
  return parseEspnSchedule(j.events)
}

/** @returns {Promise<import('../src/types.ts').SportEvent[]>} */
async function psg() {
  const main = await psgMain()
  // Complément : certaines compétitions (Coupe intercontinentale…) manquent parfois à la source principale
  try {
    const extra = await psgEspn()
    const all = addMissing(main, extra)
    console.log(`  PSG : ${all.length - main.length} match(s) ajouté(s) depuis ESPN`)
    return all
  } catch (e) {
    console.warn(`  PSG ESPN : ${e.message}`)
    return main
  }
}

async function psgMain() {
  // Source principale : calendrier fixtur.es (lien donné par l'utilisateur).
  try {
    const UA = { 'User-Agent': 'mon-calendrier (appli perso)' }
    const page = 'https://fixtur.es/up-to-date?path=paris-saint-germain'
    let r = await fetch(page, { headers: UA })
    let text = await r.text()
    if (!text.includes('BEGIN:VCALENDAR')) {
      // Page HTML : on cherche le lien d'abonnement (.ics ou webcal://)
      const links = [...text.matchAll(/(?:href|value|data-[\w-]+)=["']([^"']*(?:\.ics|webcal:|\/ics\/|calendar)[^"']*)["']/gi)].map((m) => m[1])
      console.log(`  fixtur.es : liens candidats ${JSON.stringify(links.slice(0, 8))}`)
      // Le lien est construit en JavaScript : on cherche une adresse ics.fixtur.es dans la page, sinon le format habituel.
      const inPage = text.match(/(?:https?:|webcal:)?\/\/ics\.fixtur\.es\/[^"'\s<>\\]+/i)?.[0]
      const ics = links.find((l) => /\.ics|webcal:/i.test(l)) ?? inPage ?? 'https://ics.fixtur.es/v2/paris-saint-germain.ics'
      console.log(`  fixtur.es : calendrier essayé ${ics}`)
      if (ics) {
        const url = new URL(ics.replace(/^webcal:/i, 'https:'), page).href
        r = await fetch(url, { headers: UA })
        text = await r.text()
      }
    }
    if (!r.ok || !text.includes('BEGIN:VCALENDAR')) throw new Error(`fixtur.es : pas de calendrier ICS trouvé (HTTP ${r.status})`)
    const list = parseFixtures(text)
    if (list.length) return list
    throw new Error('fixtur.es : calendrier vide')
  } catch (e) {
    console.warn(`  ${e.message} → source de secours`)
  }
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
        section: /** @type {const} */ ('esport'),
        title: `${a.name} – ${b.name}`,
        start: e.startTime,
        competition: [e.league?.name, e.blockName].filter(Boolean).join(' · '),
        tag: 'LoL',
        result: e.state === 'completed' ? `${a.result?.gameWins ?? 0}–${b.result?.gameWins ?? 0}` : undefined,
      }
    })
}

/** @returns {Promise<import('../src/types.ts').SportEvent[]>} */
async function karmineLol() {
  const url = 'https://esports-api.lolesports.com/persisted/gw/getSchedule?hl=fr-FR'
  const first = await json(url, { 'x-api-key': LOLESPORTS_KEY })
  // Une page = ~80 matchs toutes ligues confondues ; on remonte 2 pages pour avoir des résultats récents.
  const older = first.data?.schedule?.pages?.older
  const prev = older ? await json(`${url}&pageToken=${encodeURIComponent(older)}`, { 'x-api-key': LOLESPORTS_KEY }).catch(() => null) : null
  const all = [...parseLolSchedule(first), ...(prev ? parseLolSchedule(prev) : [])]
  return [...new Map(all.map((e) => [e.id, e])).values()]
}

/** Liquipedia — pages d'équipe, bloc « matchs à venir / récents ».
 *  Règles Liquipedia : User-Agent identifiable, action=parse limité à 1 requête / 30 s. */
export const LIQUIPEDIA_PAGES = [
  { wiki: 'valorant', page: 'Karmine_Corp_GC', tag: 'Valorant GC', team: /karmine/i, name: 'Karmine Corp GC' },
  { wiki: 'valorant', page: 'Gentle_Mates', tag: 'Valorant', team: /gentle ?mates/i, name: 'Gentle Mates' },
  { wiki: 'rocketleague', page: 'Gentle_Mates', tag: 'Rocket League', team: /gentle ?mates/i, name: 'Gentle Mates' },
  { wiki: 'valorant', page: 'Gentle_Mates_GC', tag: 'Valorant GC', team: /gentle ?mates/i, name: 'Gentle Mates GC' },
  { wiki: 'callofduty', page: 'Paris_Gentle_Mates', tag: 'COD', team: /gentle ?mates/i, name: 'Paris Gentle Mates' },
]

const strip = (h) => decode(h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))

/** Chaque match a un compte à rebours avec data-timestamp : on lit les équipes et le tournoi autour. */
export function parseLiquipedia(html, { wiki, tag, team, name }) {
  const out = []
  const re = /data-timestamp="(\d{9,11})"/g
  let m
  const seen = new Set()
  while ((m = re.exec(html))) {
    const ts = Number(m[1])
    // Le bloc d'un match : son conteneur (<table> de l'ancien format, ou <div class="match-info…"> du nouveau).
    const STARTS = ['<table', '<tr', 'class="match-info', 'class="brkts-match', 'class="match-row']
    const from = Math.max(m.index - 3000, ...STARTS.map((k) => html.lastIndexOf(k, m.index)))
    const ends = [html.indexOf('</table>', m.index), ...STARTS.map((k) => html.indexOf(k, m.index))].filter((x) => x > 0)
    const to = Math.min(m.index + 3000, ...ends)
    const block = html.slice(Math.max(0, from), to)
    const names = [...block.matchAll(/<a [^>]*title="([^"]+)"[^>]*>/g)]
      .map((x) => decode(x[1]))
      .filter((t) => !/^(Special|File|Category|Template|Help):|\(page does not exist\)|Twitch|YouTube|VOD|Kick|Tier|Tournaments|Counter-Strike|^Valorant$|League of Legends|^Rocket League$|Extended list/i.test(t))
    const teams = [...new Set(names)].filter((n) => !/\/|20\d\d|Stage|Season|Split|Cup|League|Championship|Masters|Series|Open|Tour|Qualifier|Game Changers|VCT|Champions/i.test(n) || team.test(n))
    const tournament = names.find((n) => /20\d\d|Stage|Season|Split|Cup|League|Championship|Masters|Series|Open|Tour|Qualifier|Game Changers|VCT|Champions|\//i.test(n) && !team.test(n))
    // Tableau de la page d'équipe : seul l'adversaire est indiqué (dernière colonne).
    const ours = teams.find((t) => team.test(t)) ?? name
    const other = [...teams].reverse().find((t) => t !== ours && !team.test(t))
    if (!ours || !other) continue
    const tour = block.match(new RegExp(`href="/${wiki}/([^"#?]+)#`))?.[1]
    // On retire l'horloge du match (« 17:00 ») avant de chercher le score « a : b »
    const score = strip(block.replace(/<span[^>]*timer-object[^>]*>[\s\S]*?<\/span>/g, ' ')).match(/\b(\d{1,2})\s*:\s*(\d{1,2})\b/)
    const start = new Date(ts * 1000).toISOString()
    const id = `lq-${wiki}-${ts}-${other}`.toLowerCase().replace(/[^\w-]+/g, '-')
    if (seen.has(id)) continue
    seen.add(id)
    const done = ts * 1000 < Date.now() - 3 * 3600e3
    out.push({
      id,
      section: /** @type {const} */ ('esport'),
      title: `${ours} – ${other}`,
      start,
      competition: (tournament ?? '').replace(/_/g, ' ').replace(/\//g, ' · '),
      tag,
      result: done && score ? `${score[1]}–${score[2]}` : undefined,
      _tour: tour ? decodeURIComponent(tour) : undefined,
      _ts: ts,
      _wiki: wiki,
      _team: team,
    })
  }
  return out
}

/** @returns {Promise<import('../src/types.ts').SportEvent[]>} */
async function liquipedia() {
  const all = []
  for (const [i, src] of LIQUIPEDIA_PAGES.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 31000)) // 1 requête / 30 s
    const url = `https://liquipedia.net/${src.wiki}/api.php?action=parse&format=json&prop=text&redirects=1&page=${src.page}`
    try {
      const j = await json(url, { 'User-Agent': 'mon-calendrier/1.0 (calendrier perso, 1 lecture par jour)', 'Accept-Encoding': 'gzip' })
      if (j.error) throw new Error(j.error.info)
      const html = j.parse?.text?.['*'] ?? ''
      const list = parseLiquipedia(html, src)
      const stamps = (html.match(/data-timestamp=/g) ?? []).length
      console.log(`  liquipedia ${src.wiki}/${src.page} : ${list.length} matchs (${stamps} horodatages dans la page)`)
      if (!list.length && stamps) {
        const k = html.indexOf('data-timestamp=')
        console.log(`  extrait : ${JSON.stringify(html.slice(Math.max(0, k - 1500), k + 1500))}`)
      }
      all.push(...list)
    } catch (e) {
      console.warn(`  liquipedia ${src.wiki}/${src.page} : ${e.message}`)
    }
  }
  if (!all.length) throw new Error('aucun match trouvé sur Liquipedia')
  await addMaps(all).catch((e) => console.warn(`  détail des maps : ${e.message}`))
  for (const e of all.filter((x) => x.maps)) console.log(`  · ${e.tag} | ${e.title} | ${e.result} | ${e.maps.map((m) => m.join(' ')).join(' ; ')}`)
  return all.map(({ _tour, _ts, _wiki, _team, ...e }) => e)
}

/**
 * Garde les maps réellement jouées : autant que la somme du score de la série.
 * (Valorant : après les maps, la fenêtre liste les joueurs et leurs stats, qui ressemblent à des maps.)
 */
export function playedMaps(maps, score) {
  if (!score) return maps
  const n = score[0] + score[1]
  return n > 0 ? maps.slice(0, n) : maps
}
const scoreOf = (result) => result?.match(/^(\d+)–(\d+)$/)?.slice(1).map(Number) ?? null

/** Fenêtres de match d'une page de tournoi → { timestamp: { left, score: [a, b], maps: [[map, a, b]] } } */
export function parsePopups(html) {
  const out = {}
  for (const chunk of html.split('brkts-popup brkts-popup-container').slice(1)) {
    const ts = chunk.slice(0, 3000).match(/data-timestamp="(\d{9,11})"/)?.[1]
    if (!ts) continue
    const cut = chunk.indexOf('brkts-popup-body')
    if (cut < 0) continue
    const head = chunk.slice(0, cut)
    const body = chunk.slice(cut, chunk.indexOf('brkts-popup-footer') > 0 ? chunk.indexOf('brkts-popup-footer') : cut + 30000)
    const teams = [...head.matchAll(/<a [^>]*title="([^"]+)"/g)].map((x) => decode(x[1]))
    // Le dernier « a : b » de l'en-tête est le score ; les premiers peuvent être l'heure (« 17:00 »)
    const hs = [...strip(head).matchAll(/(\d+)\s*:\s*(\d+)/g)].pop()
    // Corps : suite de nombres et de noms de maps (liens dont le texte n'est pas un nombre)
    const tokens = []
    const re = /<a [^>]*>([^<]+)<\/a>|<s>|>\s*(\d+)\s*</g
    let m, strike = false
    while ((m = re.exec(body))) {
      if (m[0] === '<s>') { strike = true; continue }
      if (m[1] && !/^\d+$/.test(m[1].trim())) { tokens.push({ map: decode(m[1]).trim(), strike }); strike = false }
      else if (m[2] ?? m[1]) tokens.push(+(m[2] ?? m[1]))
    }
    const maps = []
    let nums = [], cur = null
    const flush = () => {
      if (!cur) return
      const right = nums[0]
      if (right !== undefined && !cur.strike) maps.push([cur.map, cur.left, right])
    }
    const leftOf = (list) => {
      // Valorant : « 13 7 6 » = total puis mi-temps ; on prend le nombre égal à la somme des suivants
      for (let j = 0; j < list.length - 1; j++) if (list[j] === list.slice(j + 1).reduce((a, b) => a + b, 0)) return list[j]
      return list[list.length - 1]
    }
    for (const t of tokens) {
      if (typeof t === 'number') { nums.push(t); continue }
      flush()
      const rest = cur ? nums.slice(1) : nums
      cur = { map: t.map, strike: t.strike, left: rest.length ? leftOf(rest) : undefined }
      nums = []
    }
    flush()
    const score = hs ? [+hs[1], +hs[2]] : null
    out[ts] = { teams, score, maps: playedMaps(maps.filter((x) => x[1] !== undefined), score) }
  }
  return out
}

/** Ajoute le détail des maps aux matchs joués (pages de tournoi, 1 requête / 30 s, avec cache) */
async function addMaps(all) {
  const cache = {}
  for (const e of (await loadPrevious('sports.json', {})).events ?? []) if (e.maps?.length) cache[e.id] = e
  const need = []
  for (const e of all) {
    if (cache[e.id]) { e.maps = playedMaps(cache[e.id].maps, scoreOf(cache[e.id].result)); e.result = cache[e.id].result ?? e.result; continue }
    if (e._tour && e._ts * 1000 < Date.now() - 3 * 3600e3 && e._ts * 1000 > Date.now() - 90 * 86400e3) need.push(e)
  }
  const pages = [...new Set(need.map((e) => `${e._wiki}|${e._tour}`))].slice(0, 6)
  for (const key of pages) {
    const [wiki, page] = key.split('|')
    await new Promise((r) => setTimeout(r, 31000))
    try {
      const j = await json(`https://liquipedia.net/${wiki}/api.php?action=parse&format=json&prop=text&redirects=1&page=${encodeURIComponent(page)}`, { 'User-Agent': 'mon-calendrier/1.0 (calendrier perso, 1 lecture par jour)', 'Accept-Encoding': 'gzip' })
      const pops = parsePopups(j.parse?.text?.['*'] ?? '')
      let n = 0
      for (const e of need.filter((x) => `${x._wiki}|${x._tour}` === key)) {
        const p = pops[e._ts]
        if (!p?.maps.length) continue
        const us = p.teams.findIndex((t) => e._team.test(t)), them = p.teams.findIndex((t) => !e._team.test(t))
        const weLeft = us >= 0 && (them < 0 || us < them)
        e.maps = p.maps.map(([m, a, b]) => (weLeft ? [m, a, b] : [m, b, a]))
        if (p.score) e.result = weLeft ? `${p.score[0]}–${p.score[1]}` : `${p.score[1]}–${p.score[0]}`
        n++
      }
      console.log(`  maps ${wiki}/${page} : ${n} matchs détaillés`)
    } catch (err) {
      console.warn(`  maps ${wiki}/${page} : ${err.message}`)
    }
  }
}

/** MotoGP — API publique utilisée par motogp.com (Pulselive, non documentée) */
const titleCase = (t) => t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())

export function parseMotoGp(list) {
  return (Array.isArray(list) ? list : [])
    .filter((e) => /GRAND PRIX/i.test(e.name ?? '') && e.date_end && (e.kind ?? 'GP') !== 'TEST')
    .map((e) => {
      const place = (e.name.match(/GRAND PRIX OF (?:THE )?(.+)$/i)?.[1] ?? e.name).trim()
      // Séances de la catégorie MotoGP, publiées au fil de la saison (« RAC2 » = course relancée, on garde le premier départ)
      const seen = (e.broadcasts ?? []).filter((b) => b.type === 'SESSION' && b.category?.acronym === 'MGP' && b.date_start)
      const at = (/** @type {RegExp} */ code) => seen.filter((b) => code.test(b.shortname ?? '')).map((b) => b.date_start).sort((a, b) => Date.parse(a) - Date.parse(b))[0]
      const race = at(/^RAC\d?$/)
      // Leurs codes (FP1, PR, FP2) et leur ordre changent selon les saisons : on numérote les essais dans l'ordre des dates
      const free = [at(/^FP1$/), at(/^PR$/), at(/^FP2$/)].filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b))
      return {
        id: `motogp-${e.id}`,
        section: /** @type {const} */ ('moto'),
        title: gpTitle(e.name) ?? `GP ${titleCase(place)}`,
        // Pas encore d'horaires : seul le jour est sûr (le dernier du week-end)
        start: race ? new Date(race).toISOString() : `${String(e.date_end).slice(0, 10)}T12:00:00Z`,
        noTime: race ? undefined : /** @type {const} */ (true),
        sessions: sessionsOf([['essais1', free[0]], ['essais2', free[1]], ['essais3', free[2]], ['qualifs', at(/^Q1$/)], ['sprint', at(/^SPR$/)]]),
        competition: e.status === 'FINISHED' ? 'MotoGP · terminé' : 'MotoGP',
        tag: 'MotoGP',
      }
    })
}

/** @returns {Promise<import('../src/types.ts').SportEvent[]>} */
async function motogp() {
  const read = async (/** @type {number} */ year) => parseMotoGp(await json(`https://api.motogp.pulselive.com/motogp/v1/events?seasonYear=${year}`))
  const races = await withNextSeason(await read(new Date().getUTCFullYear()).catch(() => []), read)
  if (!races.length) throw new Error('aucun Grand Prix')
  return races
}

/** Sorties cinéma de la semaine en France — TMDB (clé gratuite, secret TMDB_API_KEY) */
export function parseTmdb(j) {
  return (j.results ?? []).filter((f) => f.release_date).slice(0, 15).map((f) => ({
    id: `tmdb-${f.id}`,
    section: /** @type {const} */ ('medias'),
    title: `🎬 ${f.title}`,
    start: `${f.release_date}T09:00:00Z`,
    competition: 'Sortie cinéma',
    tag: 'Cinéma',
  }))
}

/** AlloCiné : page publique « sorties de la semaine », lue une fois par jour pour un usage perso */
const decode = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&([aeiouyc])(grave|acute|circ|uml|cedil);/gi, (_, l, k) => (l + ({ grave: '\u0300', acute: '\u0301', circ: '\u0302', uml: '\u0308', cedil: '\u0327' })[k.toLowerCase()]).normalize('NFC'))
  .replace(/&oelig;/g, 'œ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').trim()

export function parseAllocine(html, wednesday) {
  const titles = [...html.matchAll(/class="[^"]*meta-title-link[^"]*"[^>]*>([^<]+)</g)].map((m) => decode(m[1]))
  return [...new Set(titles)].slice(0, 25).map((t, i) => ({
    id: `allocine-${wednesday}-${t.toLowerCase().replace(/[^\p{L}\d]+/gu, '-')}`,
    section: /** @type {const} */ ('medias'),
    title: `🎬 ${t}`,
    start: `${wednesday}T09:00:00Z`,
    competition: i < 10 ? 'Sortie cinéma · populaire' : 'Sortie cinéma',
    tag: 'Cinéma',
  }))
}

/** @returns {Promise<import('../src/types.ts').SportEvent[]>} */
async function cinema() {
  const now = new Date()
  const wedDate = new Date(now); wedDate.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 4) % 7))
  const wednesday = wedDate.toISOString().slice(0, 10)
  // Cette semaine + la semaine suivante (pages « agenda » d'AlloCiné, une par mercredi de sortie).
  const nextWed = new Date(wedDate.getTime() + 7 * 86400e3).toISOString().slice(0, 10)
  const weeks = [
    { wed: wednesday, urls: [`https://www.allocine.fr/film/agenda/sem-${wednesday}/`, 'https://www.allocine.fr/film/sorties-semaine/'] },
    { wed: nextWed, urls: [`https://www.allocine.fr/film/agenda/sem-${nextWed}/`] },
  ]
  const films = []
  for (const w of weeks) {
    for (const url of w.urls) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (mon-calendrier, appli perso)', 'Accept-Language': 'fr-FR' } })
        const list = r.ok ? parseAllocine(await r.text(), w.wed) : []
        console.log(`  allociné ${w.wed} : HTTP ${r.status}, ${list.length} films (${url})`)
        if (list.length) { films.push(...list); break }
      } catch (e) {
        console.warn(`  allociné ${w.wed} : ${e.message}`)
      }
    }
  }
  if (films.length) return films
  const key = process.env.TMDB_API_KEY
  if (!key) throw new Error('AlloCiné vide et pas de TMDB_API_KEY')
  // Les films sortent le mercredi en France : du mercredi de cette semaine au mardi d'après le prochain mercredi.
  const from = wednesday
  const to = new Date(wedDate.getTime() + 13 * 86400e3).toISOString().slice(0, 10)
  const url = `https://api.themoviedb.org/3/discover/movie?language=fr-FR&region=FR&with_release_type=3&sort_by=popularity.desc&release_date.gte=${from}&release_date.lte=${to}`
  const auth = key.length > 40 ? { Authorization: `Bearer ${key}` } : {}
  return parseTmdb(await json(key.length > 40 ? url : `${url}&api_key=${key}`, auth))
}

// À brancher plus tard (à vérifier) :
// Chaque Source et les préfixes de ses ids (vérifiés à la lecture, utilisés pour garder ses anciens événements)
export const SOURCES = [
  { name: 'f1', read: f1, prefixes: ['f1-'] },
  { name: 'psg', read: psg, prefixes: ['fx-', 'fd-', 'tsdb-', 'espn-psg-'] },
  { name: 'karmineLol', read: karmineLol, prefixes: ['lol-'] },
  { name: 'liquipedia', read: liquipedia, prefixes: ['lq-'], morningOnly: true }, // limite de requêtes stricte
  { name: 'motogp', read: motogp, prefixes: ['motogp-'] },
  { name: 'cinema', read: cinema, prefixes: ['allocine-', 'tmdb-'] },
]

if (process.argv[1]?.endsWith('fetch-sports.mjs')) await run()

async function run() {
const prev = (await loadPrevious('sports.json', {})).events ?? []
/** @type {import('../src/types.ts').SportEvent[]} */
const events = Object.values(await runSources(SOURCES, keepByPrefix(prev))).flat()
await writeFile(out, JSON.stringify({ updatedAt: new Date().toISOString(), events }, null, 2))
}
