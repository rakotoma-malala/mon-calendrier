export type SectionId = 'foot' | 'esport' | 'moto' | 'medias' | 'sorties' | 'travail'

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

/** Match / course récupéré automatiquement (public/data/sports.json) */
export interface SportEvent {
  id: string
  section: 'foot' | 'esport' | 'moto'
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

export interface AppData {
  version: 1
  events: UserEvent[]
  tasks: WorkTask[]
  medias: Media[]
}
