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

const query = (types, min, dateProp) => `
SELECT ?item ?fr ?orig ?year ?links WHERE {
  { SELECT ?item (MIN(YEAR(?d)) AS ?year) (SAMPLE(?l) AS ?links) WHERE {
      VALUES ?t { ${types.join(' ')} }
      ?item wdt:P31 ?t; wikibase:sitelinks ?l.
      FILTER(?l >= ${min})
      OPTIONAL { ?item wdt:${dateProp} ?d }
    } GROUP BY ?item }
  OPTIONAL { ?item rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
  OPTIONAL { ?item rdfs:label ?orig FILTER(LANG(?orig) = "en") }
}`

async function run(kind, min, dateProp) {
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'user-agent': UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query: query(TYPES[kind], min, dateProp) }),
  })
  if (!r.ok) throw new Error(`wikidata ${kind}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`)
  const j = await r.json()
  return j.results.bindings.map((b) => ({ kind, fr: b.fr?.value, en: b.orig?.value, year: +(b.year?.value ?? 0), links: +b.links.value }))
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
    let got
    for (let i = 0; i < 3 && !got; i++) {
      try { got = await run(kind, min, prop) } catch (e) { console.warn(`  essai ${i + 1} : ${e.message}`); await new Promise((r) => setTimeout(r, 5000)) }
    }
    if (!got) throw new Error(`échec ${kind}`)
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
