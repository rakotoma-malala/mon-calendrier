// Builds recommandés pour TES personnages. Écrits à la main (version du jeu indiquée),
// à mettre à jour à chaque grosse version : demande‑le dans le chat.
export interface Build {
  version: string
  role: string
  sets: string[] // par ordre de préférence
  sands: string[]
  goblet: string[]
  circlet: string[]
  substats: string[]
  weapons: string[]
  erTarget?: number // Recharge d'énergie visée, en %
  teams?: string[]
  tip?: string
}

/** Clé : nom du personnage tel qu'affiché par Enka en français */
export const BUILDS: Record<string, Build> = {}
