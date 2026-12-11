export type SectionId = 'foot' | 'esport' | 'moto' | 'medias' | 'jeux' | 'sorties' | 'travail'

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

export interface AppData {
  version: 1
  events: UserEvent[]
  tasks: WorkTask[]
  medias: Media[]
  games: Game[]
  genshin: GenshinState
}
