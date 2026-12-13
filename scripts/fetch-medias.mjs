// Catalogue films et séries depuis Wikidata (gratuit, sans clé), titres en français.
// Sortie : public/data/medias.json = [[titre FR, titre original|"", année|0, "f"|"s", popularité], …]
import { readFile, writeFile } from 'node:fs/promises'

const out = new URL('../public/data/medias.json', import.meta.url)
const ENDPOINT = 'https://query.wikidata.org/sparql'
const UA = 'mon-calendrier/1.0 (catalogue perso, 1 lecture par jour)'

const TYPES = {
  f: ['wd:Q11424', 'wd:Q202866', 'wd:Q24869', 'wd:Q506240'], // film, film d'animation, long métrage d'animation, téléfilm
  s: ['wd:Q5398426', 'wd:Q581714', 'wd:Q1259759', 'wd:Q63952888', 'wd:Q117467246'], // série, animée, mini-série, anime, série d'animation
}

// Une requête par type et par tranche de popularité : plus légère, pour rester sous la limite de 60 s de Wikidata.
const query = (type, min, max, dateProp) => `
SELECT ?item ?l ?fr ?orig ?d WHERE {
  ?item wdt:P31 ${type}; wikibase:sitelinks ?l.
  FILTER(?l >= ${min} && ?l < ${max})
  OPTIONAL { ?item rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
  OPTIONAL { ?item rdfs:label ?orig FILTER(LANG(?orig) = "en") }
  OPTIONAL { ?item wdt:${dateProp} ?d }
}`

async function sparql(q) {
  const t0 = Date.now()
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'user-agent': UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query: q }),
  })
  if (!r.ok) throw new Error(`HTTP ${r.status} après ${Math.round((Date.now() - t0) / 1000)} s`)
  return (await r.json()).results.bindings
}

const BANDS = [[8, 12], [12, 20], [20, 40], [40, 1000]]

async function run(kind, min, dateProp) {
  const items = new Map()
  for (const type of TYPES[kind]) {
    for (const [lo, hi] of BANDS.filter(([, hi]) => hi > min).map(([lo, hi]) => [Math.max(lo, min), hi])) {
      let rows
      for (let i = 0; i < 3 && !rows; i++) {
        try { rows = await sparql(query(type, lo, hi, dateProp)) } catch (e) { console.warn(`  ${type} [${lo},${hi}[ essai ${i + 1} : ${e.message}`); await new Promise((r) => setTimeout(r, 5000)) }
      }
      if (!rows) continue // une tranche ratée n'empêche pas le reste
      for (const b of rows) {
        const id = b.item.value
        const it = items.get(id) ?? { kind, links: +b.l.value, year: 0 }
        if (b.fr) it.fr = b.fr.value
        if (b.orig) it.en = b.orig.value
        const y = b.d ? +b.d.value.slice(0, 4) : 0
        if (y > 1800 && (!it.year || y < it.year)) it.year = y
        items.set(id, it)
      }
      console.log(`  ${type} [${lo},${hi}[ : ${rows.length} lignes`)
    }
  }
  return [...items.values()]
}

export function buildCatalog(rows) {
  const seen = new Set()
  return rows
    .filter((r) => r.fr || r.en)
    .sort((a, b) => b.links - a.links)
    .map((r) => [r.fr || r.en, r.fr && r.en && r.en !== r.fr ? r.en : '', r.year || 0, r.kind, r.links])
    .filter((r) => { const k = `${r[3]}|${r[0].toLowerCase()}|${r[2]}`; return !seen.has(k) && seen.add(k) })
}

try {
  const rows = []
  for (const [kind, min, prop] of [['f', 12, 'P577'], ['s', 8, 'P580']]) {
    const got = await run(kind, min, prop)
    console.log(`  ${kind === 'f' ? 'films' : 'séries'} : ${got.length}`)
    rows.push(...got)
  }
  const cat = buildCatalog(rows)
  if (cat.length < 1000) throw new Error(`catalogue trop petit (${cat.length})`)
  await writeFile(out, JSON.stringify(cat))
  console.log(`medias.json : ${cat.length} titres`)
} catch (e) {
  console.warn(`Catalogue films/séries non mis à jour : ${e.message}`)
  // On garde la version déjà en ligne (ou un fichier vide) pour ne pas casser la recherche.
  let prev = '[]'
  try {
    const r = await fetch(`https://${process.env.GITHUB_REPOSITORY_OWNER}.github.io/${process.env.GITHUB_REPOSITORY?.split('/')[1]}/data/medias.json`)
    if (r.ok) prev = await r.text()
  } catch {}
  try { await readFile(out) } catch { await writeFile(out, prev) }
}
