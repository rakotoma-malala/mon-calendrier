export type SectionId = 'foot' | 'esport' | 'moto' | 'medias' | 'jeux' | 'parfum' | 'lego' | 'budget' | 'sorties' | 'travail'

export interface Section {
  id: SectionId
  label: string
  emoji: string
  color: string
}

export type Repeat = 'semaine' | 'quinzaine' | 'mois' | 'an'

/** Événement saisi par toi (sortie, etc.) — planifié ou ajouté après coup */
export interface UserEvent {
  id: string
  section: SectionId
  title: string
  start: string // ISO
  end?: string // ISO, facultatif (fin de l'événement)
  allDay?: boolean // toute la journée
  note?: string
  /** Rendez-vous accepté depuis le lien partagé : id de la demande */
  rdv?: string
  /** Revient tout seul à partir de `start` (règles : src/repeat.ts) */
  repeat?: Repeat
  repeatUntil?: string // AAAA-MM-JJ, inclus
  /** Fois supprimées ou modifiées à part (AAAA-MM-JJ) */
  skip?: string[]
}

/** Étiquette posée par la source ciné : c'est elle (et rien d'autre) qui range une ligne dans « Sorties ciné » */
export const CINEMA_TAG = 'Cinéma'

/** Match, course ou sortie ciné récupéré automatiquement (public/data/sports.json) */
export interface SportEvent {
  id: string
  section: 'foot' | 'esport' | 'moto' | 'medias'
  title: string
  start: string // ISO
  competition: string
  tag?: string // ex. jeu esport : "LoL", "Valorant" ; CINEMA_TAG = sortie ciné (posé par la source)
  result?: string // ex. "3–1" ou "P1 Verstappen"
  maps?: [string, number, number][] // esport : [map, score de l'équipe suivie, score adverse]
}

export interface WorkTask {
  id: string
  date: string // AAAA-MM-JJ
  text: string
  done: boolean // false = prévue
  note?: string
  start?: string // HH:MM
  end?: string // HH:MM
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
  perfumeLog: Record<string, string> // 'aucun' = pas de parfum
  /** Parfums de la liste Fragrantica déjà importés : un parfum supprimé ne revient pas, même sur un autre téléphone */
  perfumesImported?: string[]
  legos: Lego[]
  transactions: Transaction[]
  recurrings: Recurring[]
  /** Plafond de dépenses par mois : catégorie → euros */
  limits: Record<string, number>
  /** Meilleur départ au jeu des 5 feux (ms) */
  reaction?: number
  work: WorkSettings
  /** Partage occupé/libre : id du lien secret et clé du propriétaire (gardée ici seulement) */
  share?: { id: string; owner: string; nickname?: string; note?: string }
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

// --- Classements et stats (stats.json) ---
export type StatRow = { pos: number; name: string; team?: string; bike?: string; pts: number; wins?: number }
export type StatTableRow = { pos: number; team: string; abbr?: string; logo?: string; j: number; g: number; n: number; p: number; bp?: number; bc?: number; diff: number; pts: number; note?: string }
export type CupTie = { a: string; b: string; sa: number | null; sb: number | null; winner: string | null; date: string; legs: number; pens?: string }
export type CupRound = { name: string; ties: CupTie[] }
export type PsgGame = { date: string; comp: string; opp: string; home: boolean; gf: number; ga: number; r: 'V' | 'N' | 'D' }
/** public/data/stats.json, produit par scripts/fetch-stats.mjs */
export interface StatsFile {
  updatedAt?: string
  f1?: { season: string; round?: string; drivers: StatRow[]; teams: StatRow[] }
  motogp?: { season: number; riders: StatRow[]; teams: StatRow[]; constructors: StatRow[] }
  foot?: {
    ligue1?: StatTableRow[]; ldc?: StatTableRow[]; ldcTree?: CupRound[]; cdf?: CupRound[]
    psg?: { form: PsgGame[]; stats: { joues: number; v: number; n: number; d: number; bp: number; bc: number; cleanSheets: number } }
    buteurs?: { name: string; team?: string; v: number }[]
  }
  news?: { title: string; link: string; source: string; date: string }[]
}


export type DayStatus = 'bureau' | 'tt' | 'conge' | 'rtt'

export interface WorkMeeting {
  id: string
  title: string
  start: string // HH:MM
  end?: string // HH:MM
  weekday: number // 1 = lundi … 5 = vendredi (0 = dimanche, comme Date.getDay)
  /** absent = toutes les semaines ; 1..4 = n-ième du mois ; -1 = dernier du mois */
  nth?: number
  /** Modifications d'une seule occurrence : AAAA-MM-JJ → changements (ou annulée) */
  exceptions?: Record<string, MeetingException>
}

export interface MeetingException {
  title?: string
  start?: string
  end?: string
  cancelled?: boolean
}

export interface WorkSettings {
  start: string // '09:00'
  end: string // '18:00'
  /** Statut des jours qui ne sont pas « au bureau » */
  days: Record<string, Exclude<DayStatus, 'bureau'>>
  meetings: WorkMeeting[]
  /** Congés payés : solde connu à une date, puis +perMonth au 1er de chaque mois suivant */
  cp: { base: number; baseDate: string; perMonth: number }
  /** RTT : quota annuel ; `taken` déjà pris au `baseDate` (année de baseDate) */
  /** RTT : perMonth acquis au début de chaque mois, remis à zéro au 1er janvier ; `taken` déjà pris au `baseDate` (année de baseDate) */
  rtt: { perMonth: number; taken: number; baseDate: string }
}

