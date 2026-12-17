// ---------------------------------------------------------------------------
// Réconciliation de la collection de parfums avec la base (catalogue + import Fragrantica).
// Règle d'or : on ne remplit que ce qui est vide, jamais ce que tu as saisi.
// ---------------------------------------------------------------------------
import type { Perfume } from '../types'

export type CatalogEntry = Pick<Perfume, 'name' | 'brand' | 'perfumers' | 'description' | 'notes' | 'seasons' | 'moments'>
/** Ligne d'import : une fiche, ses autres orthographes, et les anciennes notes qu'une fiche corrigée remplace */
export type ImportEntry = Omit<Perfume, 'id' | 'addedAt'> & { aliases?: string[]; replaces?: { top: string } }

export const norm = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
/** Clé souple sur le nom seul (sans accents, majuscules ni ponctuation) : retrouve tes fiches même si la marque est écrite autrement */
export const matchKey = (p: { name: string }) => norm(p.name)
const keys = (p: ImportEntry) => [matchKey(p), ...(p.aliases ?? []).map((a) => norm(a))]

/** Fiche du catalogue correspondant exactement au nom (et à la marque si elle est remplie) */
export const exactMatch = (catalog: CatalogEntry[], p: { name: string; brand: string }) =>
  catalog.find((c) => norm(c.name) === norm(p.name) && (!p.brand.trim() || norm(c.brand).includes(norm(p.brand)) || norm(p.brand).includes(norm(c.brand))))

export const fromCatalog = (x: Perfume, c: CatalogEntry): Perfume => ({
  ...x,
  perfumers: x.perfumers || c.perfumers || undefined,
  description: x.description || c.description,
  notes: { top: x.notes.top || c.notes.top, heart: x.notes.heart || c.notes.heart, base: x.notes.base || c.notes.base },
  seasons: x.seasons.length ? x.seasons : [...c.seasons],
  moments: x.moments.length ? x.moments : [...c.moments],
})

/** Fiches aux notes toutes vides : complétées depuis le catalogue (même objet si rien à changer) */
export const fillEmptyNotes = (perfumes: Perfume[], catalog: CatalogEntry[]) =>
  perfumes.map((x) => { const c = !x.notes.top && !x.notes.heart && !x.notes.base ? exactMatch(catalog, x) : undefined; return c ? fromCatalog(x, c) : x })

function fill(x0: Perfume, p: ImportEntry): Perfume {
  // Fiche corrigée (ex. EDP → Extrait) : on remplace seulement si les notes sont encore les anciennes importées.
  const old = p.replaces && x0.notes.top === p.replaces.top
  const x = old ? { ...x0, name: p.name, description: p.description, notes: p.notes } : x0
  return {
    ...x,
    perfumers: x.perfumers || p.perfumers,
    name: (p.aliases ?? []).some((a) => a.toLowerCase() === x.name.toLowerCase()) ? p.name : x.name,
    description: x.description || p.description,
    notes: { top: x.notes.top || p.notes.top, heart: x.notes.heart || p.notes.heart, base: x.notes.base || p.notes.base },
    seasons: x.seasons.length ? x.seasons : p.seasons,
    moments: x.moments.length ? x.moments : p.moments,
  }
}

/**
 * Ce que l'import changerait : parfums à ajouter (jamais un déjà importé puis supprimé : `done`),
 * fiches à compléter, et la collection résultante.
 */
export function planImport(perfumes: Perfume[], toImport: ImportEntry[], done: string[], newPerfume: (e: Omit<Perfume, 'id' | 'addedAt'>) => Perfume) {
  const own = (p: ImportEntry) => perfumes.find((x) => keys(p).includes(matchKey(x)))
  const missing = toImport.filter((p) => !own(p) && !done.includes(matchKey(p)))
  const incomplete = toImport.filter((p) => { const x = own(p); return x && JSON.stringify(fill(x, p)) !== JSON.stringify(x) })
  const result = [
    ...perfumes.map((x) => { const p = toImport.find((q) => keys(q).includes(matchKey(x))); return p ? fill(x, p) : x }),
    ...missing.map(({ aliases: _a, replaces: _r, ...p }) => newPerfume(p)),
  ]
  return { missing, incomplete, result, done: [...new Set([...done, ...toImport.map(matchKey)])] }
}
