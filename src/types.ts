export type SectionId = 'foot' | 'esport' | 'moto' | 'medias' | 'jeux' | 'parfum' | 'lego' | 'budget' | 'sorties' | 'travail'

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
  end?: string // ISO, facultatif (fin de l'événement)
  allDay?: boolean // toute la journée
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
  maps?: [string, number, number][] // esport : [map, score de l'équipe suivie, score adverse]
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
  year?: number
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
  transactions: Transaction[]
  recurrings: Recurring[]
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

export type TxKind = 'depense' | 'revenu'

/** Une dépense ou une rentrée d'argent */
export interface Transaction {
  id: string
  date: string // AAAA-MM-JJ
  kind: TxKind
  amount: number // en euros, toujours positif
  label: string
  category: string // catégorie de dépense, ou source de revenu
  note?: string
  recurringId?: string // générée automatiquement par une récurrence
  dueDate?: string // échéance d'origine (si tu as déplacé la date)
  ignored?: boolean // échéance récurrente supprimée à la main : ne pas la recréer
}

/** Dépense ou revenu qui revient tout seul (loyer, abonnement, salaire…) */
export interface Recurring {
  id: string
  kind: TxKind
  label: string
  amount: number
  category: string
  frequency: 'mensuel' | 'hebdo' | 'annuel' | 'dates'
  /** Fréquence « dates » : chaque échéance choisie à la main (jours différents) */
  dates?: string[]
  /** Mensuel : même jour chaque mois (défaut), dernier jour du mois, ou dernier jour ouvré (lun–ven) */
  rule?: 'jour' | 'dernier' | 'dernier-ouvre'
  start: string // première échéance AAAA-MM-JJ ; le jour du mois/semaine/an en découle
  end?: string
  note?: string
}
