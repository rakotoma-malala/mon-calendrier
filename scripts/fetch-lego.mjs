// Catalogue Lego (tous les sets) depuis les exports publics de Rebrickable, sans clé.
// Sortie : public/data/lego-sets.json = [[numéro, nom, année, gamme, pièces], …]
import { writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'

const BASE = 'https://cdn.rebrickable.com/media/downloads/'
const out = new URL('../public/data/lego-sets.json', import.meta.url)

async function csv(name) {
  const r = await fetch(BASE + name, { headers: { 'user-agent': 'mon-calendrier/1.0 (catalogue perso, 1 lecture par jour)' } })
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`)
  return parseCsv(gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8'))
}

export function parseCsv(text) {
  const rows = []
  let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const [head, ...data] = rows
  return data.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}

export function buildCatalog(sets, themes) {
  const byId = new Map(themes.map((t) => [t.id, t]))
  const root = (id) => { let t = byId.get(id); while (t?.parent_id) t = byId.get(t.parent_id) ?? t; return t?.name ?? '' }
  return sets
    .filter((s) => Number(s.num_parts) > 0)
    .map((s) => [s.set_num.replace(/-1$/, ''), s.name, Number(s.year), root(s.theme_id), Number(s.num_parts)])
}

async function previous() {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '/').split('/')
  const r = await fetch(`https://${owner}.github.io/${repo}/data/lego-sets.json`)
  return r.ok ? r.text() : null
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const [sets, themes] = await Promise.all([csv('sets.csv.gz'), csv('themes.csv.gz')])
    const cat = buildCatalog(sets, themes)
    await writeFile(out, JSON.stringify(cat))
    console.log(`✓ lego: ${cat.length} sets`)
  } catch (e) {
    const old = await previous().catch(() => null)
    if (old) { await writeFile(out, old); console.log(`✗ lego: ${e.message} — catalogue précédent gardé`) }
    else { await writeFile(out, '[]'); console.log(`✗ lego: ${e.message}`) }
  }
}
