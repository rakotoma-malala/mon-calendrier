// Lecture de Wikidata pour les films et séries. Le catalogue (medias.json) et les prochains épisodes (episodes.json)
// se rejoignent sur le téléphone par le titre et l'année : les deux les choisissent donc ici, et nulle part ailleurs.
const ENDPOINT = 'https://query.wikidata.org/sparql'
const UA = 'mon-calendrier/1.0 (catalogue perso, 1 lecture par jour)'

/** Une requête, relancée si elle échoue (limite de 60 s par requête chez Wikidata) */
export async function sparql(query, { tries = 3, wait = 5000 } = {}) {
  for (let i = 1; ; i++) {
    const t0 = Date.now()
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'user-agent': UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ query }),
      })
      if (!r.ok) throw new Error(`HTTP ${r.status} après ${Math.round((Date.now() - t0) / 1000)} s`)
      return (await r.json()).results.bindings
    } catch (e) {
      if (i >= tries) throw new Error(`Wikidata : ${e.message}`, { cause: e })
      console.warn(`  Wikidata, essai ${i} : ${e.message}`)
      await new Promise((ok) => setTimeout(ok, wait))
    }
  }
}

/** Ce que `collect` attend, à mettre dans la requête après `?item wikibase:sitelinks ?l` */
export const names = (dateProp) => `
  OPTIONAL { ?item rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item wdt:${dateProp} ?d }`

/** Lignes d'une réponse → une fiche par film ou série : titres, première année, popularité. `into` : à compléter */
export function collect(rows, into = new Map()) {
  for (const b of rows) {
    const id = b.item.value, it = into.get(id) ?? { links: Number(b.l.value), year: 0 }
    if (b.fr) it.fr = b.fr.value
    if (b.en) it.en = b.en.value
    const y = b.d ? Number(b.d.value.slice(0, 4)) : 0
    if (y > 1800 && (!it.year || y < it.year)) it.year = y
    into.set(id, it)
  }
  return into
}

/** [titre FR, titre original ou "", année ou 0] : début d'une ligne dans les deux fichiers. undefined = aucun titre */
export const headOf = (it) => (it.fr || it.en ? [it.fr || it.en, it.fr && it.en && it.en !== it.fr ? it.en : '', it.year || 0] : undefined)
