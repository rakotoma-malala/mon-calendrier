// Récupère les calendriers sportifs et écrit public/data/sports.json.
// Lancé chaque jour par .github/workflows/deploy.yml. Chaque source est isolée :
// si l'une échoue, les autres sont quand même publiées.
import { writeFile } from 'node:fs/promises'

const out = new URL('../public/data/sports.json', import.meta.url)

async function json(url) {
  const r = await fetch(url)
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

// TODO — sources à brancher (à vérifier) :
//  - PSG : football-data.org (clé API gratuite, en secret GitHub FOOTBALL_DATA_KEY)
//  - Karmine Corp (LoL, GC) et Gentlemates : PandaScore (clé gratuite) ou Liquipedia
//  - MotoGP : pas d'API officielle gratuite connue, à étudier
const sources = { f1 }

const events = []
for (const [name, fn] of Object.entries(sources)) {
  try {
    const list = await fn()
    events.push(...list)
    console.log(`✓ ${name}: ${list.length}`)
  } catch (e) {
    console.warn(`✗ ${name}: ${e.message}`)
  }
}

await writeFile(out, JSON.stringify({ updatedAt: new Date().toISOString(), events }, null, 2))
