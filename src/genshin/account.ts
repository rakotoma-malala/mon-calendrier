// Format de public/data/genshin.json, produit chaque jour par scripts/fetch-genshin.mjs (Enka.Network).
export interface GenshinChar {
  id: number
  name: string
  element: string
  level: number
  constellation: number
  talents: number[] // attaque normale, compétence, déchaînement
  weapon?: { name: string; level: number; refinement: number }
  sets: Record<string, number> // nom du set → nombre de pièces
  mainStats: Record<string, string> // sablier/coupe/diadème → stat
  stats: { hp: number; atk: number; def: number; em: number; er: number; cr: number; cd: number; dmgBonus: number }
}

export interface GenshinAccount {
  updatedAt: string
  uid: string
  nickname?: string
  adventureRank?: number
  worldLevel?: number
  abyss?: string
  characters: GenshinChar[]
  error?: string
}

export const critValue = (c: GenshinChar) => Math.round((c.stats.cr * 2 + c.stats.cd) * 100)
