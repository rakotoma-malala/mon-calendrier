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

// Gammes en français (noms officiels LEGO France quand ils existent)
export const THEMES_FR = {
  'Star Wars': 'Star Wars', 'Technic': 'Technic', 'City': 'City', 'Creator': 'Creator', 'Creator Expert': 'Creator Expert',
  'Icons': 'Icons', 'Ideas': 'Ideas', 'Friends': 'Friends', 'Ninjago': 'Ninjago', 'Duplo': 'Duplo', 'Harry Potter': 'Harry Potter',
  'Super Heroes Marvel': 'Super Heroes Marvel', 'Super Heroes DC': 'Super Heroes DC', 'Castle': 'Château', 'Pirates': 'Pirates',
  'Space': 'Espace', 'Town': 'Ville', 'Train': 'Trains', 'Trains': 'Trains', 'Architecture': 'Architecture', 'Botanical Collection': 'Botanique',
  'Botanicals': 'Botanique', 'Art': 'Art', 'Disney': 'Disney', 'Disney Princess': 'Disney Princesses', 'Minecraft': 'Minecraft',
  'Speed Champions': 'Speed Champions', 'Jurassic World': 'Jurassic World', 'Classic': 'Classique', 'Bricks and Pieces': 'Briques et pièces',
  'Books': 'Livres', 'Gear': 'Accessoires', 'Key Chain': 'Porte-clés', 'Collectible Minifigures': 'Minifigurines à collectionner',
  'Seasonal': 'Saisonnier', 'Holiday & Event': 'Fêtes et événements', 'Promotional': 'Promotionnel', 'Bionicle': 'Bionicle',
  'Hero Factory': 'Hero Factory', 'Chima': 'Chima', 'Elves': 'Elves', 'Nexo Knights': 'Nexo Knights', 'Monkie Kid': 'Monkie Kid',
  'Dreamzzz': 'DREAMZzz', 'DREAMZzz': 'DREAMZzz', 'Animal Crossing': 'Animal Crossing', 'Super Mario': 'Super Mario',
  'The Lord of the Rings': 'Le Seigneur des anneaux', 'The Hobbit': 'Le Hobbit', 'Indiana Jones': 'Indiana Jones',
  'Avatar': 'Avatar', 'Wicked': 'Wicked', 'Sonic the Hedgehog': 'Sonic', 'Fortnite': 'Fortnite', 'Education': 'Éducation',
  'Mindstorms': 'Mindstorms', 'Dots': 'DOTS', 'Vidiyo': 'Vidiyo', 'Racers': 'Racers', 'Agents': 'Agents', 'Atlantis': 'Atlantis',
  'Adventurers': 'Aventuriers', 'Western': 'Western', 'Vikings': 'Vikings', 'Sports': 'Sports', 'Fabuland': 'Fabuland',
  'Belville': 'Belville', 'Scala': 'Scala', 'Homemaker': 'Maison', 'Juniors': 'Juniors', '4 Juniors': 'Juniors',
  'Galaxy Squad': 'Galaxy Squad', 'Alien Conquest': 'Alien Conquest', 'Power Miners': 'Power Miners', 'Exo-Force': 'Exo-Force',
  'Model Team': 'Model Team', 'Modular Buildings': 'Bâtiments modulaires', 'Advanced Models': 'Modèles avancés',
  'Brickheadz': 'BrickHeadz', 'BrickHeadz': 'BrickHeadz', 'Spider-Man': 'Spider-Man', 'Batman': 'Batman', 'Toy Story': 'Toy Story',
  'Cars': 'Cars', 'Frozen': 'La Reine des neiges', 'Unikitty': 'Unikitty', 'The LEGO Movie': 'La Grande Aventure LEGO',
  'The LEGO Movie 2': 'La Grande Aventure LEGO 2', 'Hidden Side': 'Hidden Side', 'Overwatch': 'Overwatch',
  'Pick a Brick': 'Pick a Brick', 'Supplemental': 'Pièces supplémentaires', 'Service Packs': 'Pièces détachées',
  'LEGO Brand Store': 'Magasins LEGO', 'Collectible Minifigures Series': 'Minifigurines à collectionner',
}
const fr = (t) => THEMES_FR[t] ?? t

export function buildCatalog(sets, themes) {
  const byId = new Map(themes.map((t) => [t.id, t]))
  const root = (id) => { let t = byId.get(id); while (t?.parent_id) t = byId.get(t.parent_id) ?? t; return t?.name ?? '' }
  return sets
    .filter((s) => Number(s.num_parts) > 0)
    .map((s) => [s.set_num.replace(/-1$/, ''), s.name, Number(s.year), fr(root(s.theme_id)), Number(s.num_parts)])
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
