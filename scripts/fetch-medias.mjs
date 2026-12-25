// Catalogue films et séries depuis Wikidata (gratuit, sans clé), titres en français.
// Sortie : public/data/medias.json = [[titre FR, titre original|"", année|0, "f"|"s", popularité], …]
import { writeFile } from 'node:fs/promises'
import { loadPreviousText } from './lib/previous.mjs'
import { collect, headOf, names, sparql } from './lib/wikidata.mjs'

const out = new URL('../public/data/medias.json', import.meta.url)

const FILMS = { kind: 'f', label: 'films', min: 12, date: 'P577', types: ['wd:Q11424', 'wd:Q202866', 'wd:Q24869', 'wd:Q506240'] } // film, film d'animation, long métrage d'animation, téléfilm
const SERIES = { kind: 's', label: 'séries', min: 8, date: 'P580', types: ['wd:Q5398426', 'wd:Q581714', 'wd:Q1259759', 'wd:Q63952888', 'wd:Q117467246'] } // série, animée, mini-série, anime, série d'animation

// Une requête par type et par tranche de popularité : plus légère, pour rester sous la limite de 60 s de Wikidata.
const BANDS = [[8, 12], [12, 20], [20, 40], [40, 1000]]
const query = (type, min, max, date) => `
SELECT ?item ?l ?fr ?en ?d WHERE {
  ?item wdt:P31 ${type}; wikibase:sitelinks ?l.
  FILTER(?l >= ${min} && ?l < ${max})${names(date)}
}`

async function read({ label, min, date, types }) {
  const items = new Map()
  for (const type of types) {
    for (const [lo, hi] of BANDS.filter(([, hi]) => hi > min)) {
      try {
        const rows = await sparql(query(type, Math.max(lo, min), hi, date))
        collect(rows, items)
        console.log(`  ${type} [${lo},${hi}[ : ${rows.length} lignes`)
      } catch (e) { console.warn(`  ${type} [${lo},${hi}[ ignorée : ${e.message}`) } // une tranche ratée n'empêche pas le reste
    }
  }
  console.log(`  ${label} : ${items.size}`)
  return [...items.values()]
}

/** Fiches → lignes du catalogue, les plus connues d'abord, sans doublon (même nature, même titre, même année) */
export function buildCatalog({ films = [], series = [] }) {
  const seen = new Set()
  return [...films.map((it) => [it, FILMS.kind]), ...series.map((it) => [it, SERIES.kind])]
    .sort(([a], [b]) => b.links - a.links)
    .flatMap(([it, kind]) => { const h = headOf(it); return h ? [[...h, kind, it.links]] : [] })
    .filter((r) => { const k = `${r[3]}|${r[0].toLowerCase()}|${r[2]}`; return !seen.has(k) && seen.add(k) })
}

async function main() {
  try {
    const cat = buildCatalog({ films: await read(FILMS), series: await read(SERIES) })
    if (cat.length < 1000) throw new Error(`catalogue trop petit (${cat.length})`)
    await writeFile(out, JSON.stringify(cat))
    console.log(`medias.json : ${cat.length} titres`)
  } catch (e) {
    console.warn(`Catalogue films/séries non mis à jour : ${e.message}`)
    // On garde la version déjà en ligne (ou un fichier vide) pour ne pas casser la recherche.
    await writeFile(out, (await loadPreviousText('medias.json')) ?? '[]')
  }
}
if (process.argv[1]?.endsWith('fetch-medias.mjs')) await main()
