export type SectionId = 'foot' | 'esport' | 'moto' | 'medias' | 'jeux' | 'parfum' | 'lego' | 'sorties' | 'travail'

export interface Section {
  id: SectionId
  label: string
  emoji: string
  color: string
}

/** Événement saisi par toi (sortie, etc.) — planifié ou ajouté après coup */
export interface UserEvent {
  id: string
  section: SectionId
  title: string
  start: string // ISO
  note?: string
}

/** Match, course ou sortie ciné récupéré automatiquement (public/data/sports.json) */
export interface SportEvent {
  id: string
  section: 'foot' | 'esport' | 'moto' | 'medias'
  title: string
  start: string // ISO
  competition: string
  tag?: string // ex. jeu esport : "LoL", "Valorant"
  result?: string // ex. "3–1" ou "P1 Verstappen"
}

export interface WorkTask {
  id: string
  date: string // AAAA-MM-JJ
  text: string
  done: boolean // false = prévue
}

export type MediaKind = 'serie' | 'film' | 'livre'
export type MediaStatus = 'a-voir' | 'en-cours' | 'termine'

export interface Media {
  id: string
  kind: MediaKind
  title: string
  status: MediaStatus
  progress?: string // "S2E5", "p. 120"
  rating?: number // 1–5
  review?: string
  finishedAt?: string // AAAA-MM-JJ
}

export type GameStatus = 'a-jouer' | 'en-cours' | 'termine'

export interface Game {
  id: string
  title: string
  platform: string // PC, PS5, Switch, Mobile…
  status: GameStatus
  progress?: string // "Chapitre 4", "45 h"
  rating?: number // 1–5
  review?: string
  finishedAt?: string // AAAA-MM-JJ
}

export interface GenshinState {
  uid?: string
  /** Cases cochées : clé de période (jour/semaine/mois) → ids des tâches faites */
  checks: Record<string, string[]>
  /** Résine saisie à la main + moment de la saisie, pour estimer la résine actuelle */
  resin?: { value: number; at: string }
}

export interface Perfume {
  id: string
  name: string
  brand: string
  list: 'collection' | 'wishlist'
  description?: string
  notes: { top: string; heart: string; base: string }
  seasons: string[] // Printemps, Été, Automne, Hiver
  moments: string[] // Journée, Soirée, Bureau, Rendez‑vous…
  perfumers?: string // le ou les nez
  /** Flacon terminé, et est-ce que je le rachète */
  finished?: { date: string; rebuy: 'oui' | 'non' | 'peut-etre' }
  size?: string // "100 ml", "décant 10 ml"
  addedAt: string
}

export interface AppData {
  version: 1
  events: UserEvent[]
  tasks: WorkTask[]
  medias: Media[]
  games: Game[]
  genshin: GenshinState
  perfumes: Perfume[]
  /** Parfum du jour : AAAA-MM-JJ → id du parfum */
  perfumeLog: Record<string, string>
  legos: Lego[]
}

export type LegoStatus = 'a-construire' | 'en-cours' | 'construit' | 'range' | 'wishlist'

export interface Lego {
  id: string
  name: string
  setNumber?: string // ex. 10305
  theme?: string // ex. Icons, Technic
  pieces?: number
  year?: number
  status: LegoStatus
  note?: string
  addedAt: string
}
