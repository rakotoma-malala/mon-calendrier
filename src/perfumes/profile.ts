// ---------------------------------------------------------------------------
// Profil parfum : familles, notes et maisons préférées, pesées par les jours portés, et ce qui manque à la
// collection. Règles pures, testées ; affiche dans src/perfumes/poster.ts.
// ---------------------------------------------------------------------------
import type { Perfume } from '../types'
import { frequency, SEASONS, type Log, type Season } from './log'
import { norm, type CatalogEntry } from './reconcile'

export type Family = 'boise' | 'ambre' | 'floral' | 'agrumes' | 'epice' | 'gourmand' | 'fruite' | 'musque' | 'aromatique' | 'cuir' | 'frais'
export const FAMILIES: Record<Family, { icon: string; name: string; color: string; /** Le surnom de l'affiche */ title: string }> = {
  boise: { icon: '🪵', name: 'Boisé', color: '#b98555', title: 'Cabane au fond des bois' },
  ambre: { icon: '🔥', name: 'Ambré', color: '#f0992e', title: 'Coin du feu' },
  floral: { icon: '🌹', name: 'Floral', color: '#ec5f92', title: 'Bouquet qui marche' },
  agrumes: { icon: '🍋', name: 'Agrumes', color: '#f4d03f', title: 'Citron pressé' },
  epice: { icon: '🌶️', name: 'Épicé', color: '#e5533d', title: 'Marché aux épices' },
  gourmand: { icon: '🍮', name: 'Gourmand', color: '#d9a066', title: 'Pâtisserie ambulante' },
  fruite: { icon: '🍐', name: 'Fruité', color: '#8fce4f', title: 'Corbeille de fruits' },
  musque: { icon: '🧼', name: 'Musqué', color: '#b9c3dd', title: 'Linge tout propre' },
  aromatique: { icon: '🌿', name: 'Aromatique', color: '#4fb477', title: 'Garrigue en été' },
  cuir: { icon: '🧥', name: 'Cuir et tabac', color: '#a0604a', title: 'Vieux blouson, bon cigare' },
  frais: { icon: '🌊', name: 'Frais et thé', color: '#4fb6d8', title: 'Fenêtre ouverte sur la mer' },
}
/** Première ligne qui correspond (l'ordre compte : « poivre rose » est épicé, « bois de rose » boisé) */
const RULES: [Family, RegExp][] = [
  ['epice', /poivre|baies? roses?|cardamome|cannelle|muscade|safran|gingembre|coriandre|cumin|girofle|epice|piment|carvi|anis|genievre|curcuma|wasabi/],
  ['gourmand', /vanill|tonka|pralin|caramel|cacao|chocolat|cafe|miel|amande|sucre|toffee|guimauve|\blait|lacte|creme|rhum|cognac|whisky|liqueur|chataigne|\briz\b|datte|coco|reglisse|coumarine|cire d/],
  ['agrumes', /bergamote|citron|mandarine|\borange\b|pamplemousse|pomelo|yuzu|cedrat|petitgrain|limoncello|agrumes|verveine|litsea/],
  ['fruite', /poire|pomme|peche(?!r)|abricot|prune|frambois|fraise|cassis|cerise|litchi|ananas|figu|melon|mangue|rhubarbe|\bmure|fruits|grenade|coing|airelle|mirabelle|nectarine|sapotille|\bcajou/],
  ['cuir', /cuir|daim|tabac|bouleau|styrax|fume/],
  ['musque', /musc|ambrette|cashmeran|cachem|aldehyde|poudre/],
  ['boise', /cedre|santal|vetiver|patchouli|\bbois|oud|gaiac|mousse|chene|papyrus|akigala|amyris|cypriol|acajou|georgywood|orcanox/],
  ['ambre', /ambr|cetalox|labdanum|ciste|benjoin|encens|oliban|myrrhe|opopanax|opoponax|baume|resine/],
  ['aromatique', /lavand|sauge|romarin|menthe|basilic|thym|laurier|armoise|camphre|myrte|fenouil|davana|hysope|angelique|\bpin\b|cypres|genevrier|sapin|elemi|lentisque|kunzea|buchu/],
  ['frais', /marin|\bsel\b|algue|calone|mineral|silex|lotus|nenuphar|cotiere|\bthe\b|\bmate\b|galbanum|roseau|vert|\bsale\b|beton|gin\b/],
  ['floral', /./],
]
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‑]/g, "'").toLowerCase().trim()
export const familyOf = (note: string): Family => RULES.find(([, re]) => re.test(plain(note)))![0]

/** « bergamote de Calabre » → « Bergamote » : le nom sous lequel la note est comptée */
const BARE = ['bergamote', 'vanille', 'patchouli', 'jasmin', 'cèdre', 'santal', 'vétiver', 'rose', 'iris', 'mandarine', 'citron', 'lavande', 'néroli', 'cuir', 'violette', 'cardamome', 'ylang', 'musc', 'encens', 'fleur d’oranger']
export function noteName(note: string) {
  const n = plain(note).replace(/\(.*$/, '').trim()
  const b = /poivre|baie|bois de rose|citron vert|citron caviar/.test(n) ? undefined : BARE.find((x) => new RegExp(`\\b${plain(x)}s?\\b`).test(n))
  const s = b ?? note.replace(/\(.*$/, '').trim().toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const notesOf = (p: { notes: Perfume['notes'] }) => [p.notes.top, p.notes.heart, p.notes.base].flatMap((s) => (s ?? '').split(/[,;]/)).map((s) => s.trim()).filter(Boolean)

function familyShare(p: { notes: Perfume['notes'] }) {
  const notes = notesOf(p), out = new Map<Family, number>()
  for (const n of notes) { const f = familyOf(n); out.set(f, (out.get(f) ?? 0) + 1 / notes.length) }
  return out
}
const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))

export interface Missing { family: Family; idea?: { name: string; brand: string } }
/** `undefined` tant qu'il n'y a pas au moins 3 parfums avec leurs notes */
export function perfumeProfile(perfumes: Perfume[], log: Log, catalog: Pick<CatalogEntry, 'brand' | 'name' | 'notes'>[] = []) {
  const mine = perfumes.filter((p) => p.list === 'collection' && notesOf(p).length)
  if (mine.length < 3) return undefined
  const worn = new Map(frequency(log).map((x) => [x.id, x.count]))
  const fam = new Map<Family, number>(), notes = new Map<string, number>(), houses = new Map<string, number>(), noses = new Map<string, number>()
  let total = 0
  for (const p of mine) {
    // Un parfum pèse ce que tu le portes, plus un peu parce que tu l'as choisi
    const w = 1 + (worn.get(p.id) ?? 0)
    total += w
    for (const [f, s] of familyShare(p)) fam.set(f, (fam.get(f) ?? 0) + s * w)
    for (const n of new Set(notesOf(p).map(noteName))) notes.set(n, (notes.get(n) ?? 0) + w)
    if (p.brand) houses.set(p.brand, (houses.get(p.brand) ?? 0) + w)
    for (const n of new Set((p.perfumers ?? '').split(/,| et | & /).map((x) => x.trim()).filter(Boolean))) noses.set(n, (noses.get(n) ?? 0) + w)
  }
  const families = (Object.keys(FAMILIES) as Family[]).map((family) => ({ family, part: (fam.get(family) ?? 0) / total })).sort((a, b) => b.part - a.part)
  const loved = top(notes).slice(0, 8).map(([n]) => n)
  const owned = new Set(perfumes.map((p) => norm(`${p.brand} ${p.name}`)))
  // Familles presque absentes : un parfum du catalogue qui en a, avec tes notes préférées dedans
  const missing = families.filter((x) => x.part < 0.05).reverse().slice(0, 2).map(({ family }): Missing => {
    const idea = catalog.filter((c) => !owned.has(norm(`${c.brand} ${c.name}`))).map((c) => ({ c, s: familyShare(c).get(family) ?? 0, common: notesOf(c).map(noteName).filter((n) => loved.includes(n)).length }))
      .filter((x) => x.s >= 0.25).sort((a, b) => b.common - a.common || b.s - a.s || a.c.name.localeCompare(b.c.name))[0]?.c
    return { family, idea: idea && { name: idea.name, brand: idea.brand } }
  })
  const seasons = SEASONS.filter((s) => !mine.some((p) => !p.finished && p.seasons.includes(s))) as Season[]
  return {
    count: mine.length, days: [...worn].filter(([id]) => mine.some((p) => p.id === id)).reduce((n, [, c]) => n + c, 0),
    title: FAMILIES[families[0].family].title, families,
    notes: loved.slice(0, 5).map((name) => ({ name, in: mine.filter((p) => notesOf(p).some((n) => noteName(n) === name)).length })),
    houses: top(houses).slice(0, 3).map(([name]) => ({ name, count: mine.filter((p) => p.brand === name).length })),
    nose: top(noses).filter(([n]) => mine.filter((p) => p.perfumers?.includes(n)).length > 1)[0]?.[0],
    missing, seasons,
  }
}
export type PerfumeProfile = NonNullable<ReturnType<typeof perfumeProfile>>
