export type SectionId = 'foot' | 'esport' | 'moto' | 'medias' | 'jeux' | 'parfum' | 'style' | 'lego' | 'budget' | 'sorties' | 'travail' | 'courses' | 'pense' | 'lieux'

export interface Section {
  id: SectionId
  /** Rayon du Garage ; « sport » sert aussi de filtre au calendrier */
  group: 'quotidien' | 'sport' | 'loisirs'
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
  /** Horaire que la personne connaît, « début|fin » : dit qui a bougé si les deux diffèrent (src/shareSync.ts) */
  rdvAt?: string
  /** Revient tout seul à partir de `start` (règles : src/repeat.ts) */
  repeat?: Repeat
  repeatUntil?: string // AAAA-MM-JJ, inclus
  /** Fois supprimées ou modifiées à part (AAAA-MM-JJ) */
  skip?: string[]
  /** Anniversaire : année de naissance, si elle est connue (pour l'âge) */
  born?: number
  /** Compte à rebours affiché sur l'accueil */
  countdown?: boolean
  /** Temps de trajet, en minutes : dit quand partir (src/travel.ts) */
  travel?: number
}

/** Étiquette posée par la source ciné : c'est elle (et rien d'autre) qui range une ligne dans « Sorties ciné » */
export const CINEMA_TAG = 'Cinéma'

/** Séance d'un week-end de course, hors course elle-même (src/weekend.ts) */
export type SessionKind = 'essais1' | 'essais2' | 'essais3' | 'qualifsSprint' | 'sprint' | 'qualifs'
export interface RaceSession { k: SessionKind; start: string }

/** Match, course ou sortie ciné récupéré automatiquement (public/data/sports.json) */
export interface SportEvent {
  id: string
  section: 'foot' | 'esport' | 'moto' | 'medias'
  title: string
  start: string // ISO
  competition: string
  tag?: string // ex. jeu esport : "LoL", "Valorant" ; CINEMA_TAG = sortie ciné (posé par la source)
  result?: string // ex. "3–1" ou "P1 Verstappen"
  podium?: string[] // F1 terminée : les 3 premiers, noms complets comme dans le classement
  sessions?: RaceSession[] // F1 et MotoGP : essais, qualifs et sprint, dans l'ordre
  noTime?: true // le jour est sûr, l'heure n'est pas encore publiée (MotoGP en début de saison)
  maps?: [string, number, number][] // esport : [map, score de l'équipe suivie, score adverse]
  /** Posé sur le téléphone, jamais par une source : un résultat existe, le mode sans spoil le cache (src/spoil.ts) */
  veiled?: true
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
/** La suite attendue d'une série finie : saison et date quand elles sont annoncées ; `running` : déjà en cours de diffusion */
export interface Sequel { season?: number; day?: string; running?: true }

export interface Media {
  id: string
  kind: MediaKind
  title: string
  year?: number
  status: MediaStatus
  progress?: string // "S2E5", "p. 120"
  rating?: number // 1–5
  review?: string
  finishedAt?: string // AAAA-MM-JJ, gardé si on reprend une saison plus tard
  /** Série finie : en attente de la suite ; false = « je n'attends plus » (ne jamais la remettre tout seul) */
  sequel?: Sequel | false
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
  price?: number // prix payé, en euros
  /** Niveau du flacon noté un jour donné : part de la taille (1 = plein) */
  level?: { part: number; at: string }
  addedAt: string
}

/** Pièce de la garde-robe (sneakers, vêtements) */
export type WearKind = 'sneakers' | 'veste' | 'pull' | 'haut' | 'bas' | 'accessoire'
export interface Wear {
  id: string
  /** Le vêtement seul (« Hoodie ») ; pièces d'avant : couleur comprise tant que `color` est absent */
  name: string
  /** Couleur ; '' = sans couleur (lecture : `wearParts`, src/wardrobe.ts) */
  color?: string
  /** Nombre d'exemplaires (absent = 1) */
  count?: number
  brand?: string
  kind: WearKind
  /** Pull ou cardigan rangé exprès dans une autre catégorie : ne plus le déplacer */
  kindFixed?: true
  price?: number
  addedAt: string
}

/** Resto ou lieu à tester / déjà fait */
export type PlaceKind = 'resto' | 'cafe' | 'bar' | 'sortie'
export interface Place {
  id: string
  name: string
  kind: PlaceKind
  where?: string
  status: 'a-tester' | 'fait'
  rating?: number // 1–5
  review?: string
  doneAt?: string // AAAA-MM-JJ
  addedAt: string
}

/** « Ça fait combien de temps ? » : chose à refaire de temps en temps */
export interface Chore {
  id: string
  name: string
  /** À refaire tous les … jours (absent = juste noter la dernière fois) */
  every?: number
  /** Jours où c'est fait (AAAA-MM-JJ), du plus ancien au plus récent */
  done: string[]
}

/** Papier, garantie, assurance, engagement : une date à ne pas rater */
export interface Paper {
  id: string
  name: string
  due: string // AAAA-MM-JJ
  /** Prévenir combien de jours avant */
  before: number
  note?: string
}

export interface Gift {
  id: string
  who: string
  idea: string
  price?: number
  addedAt: string
  givenAt?: string // AAAA-MM-JJ
}

export interface Debt {
  id: string
  who: string
  amount: number
  /** true = c'est moi qui dois */
  mine: boolean
  what?: string
  date: string // AAAA-MM-JJ
  settledAt?: string // AAAA-MM-JJ
  /** Née d'une dépense partagée : id de la dépense */
  txId?: string
}

/** Envie d'achat : on en reparle à `askAt`, à froid */
export interface Wish {
  id: string
  name: string
  price?: number
  addedAt: string
  askAt: string // AAAA-MM-JJ
  decided?: 'achete' | 'non'
  decidedAt?: string
}

export interface PackItem { id: string; name: string; done?: boolean }
export type Climate = 'chaud' | 'doux' | 'froid'
/** Valise : une liste à cocher pour un départ */
export interface Trip {
  id: string
  name: string
  from: string // AAAA-MM-JJ
  to: string // AAAA-MM-JJ, inclus
  climate: Climate
  rain?: boolean
  items: PackItem[]
}

export type TicketKind = 'match' | 'concert' | 'train' | 'avion' | 'autre'
/** Billet : tout ce qu'il faut avoir sous la main le jour J */
export interface Ticket {
  id: string
  kind: TicketKind
  name: string
  day: string // AAAA-MM-JJ
  time?: string // HH:MM
  end?: string // HH:MM
  where?: string
  gate?: string // porte, voiture
  seat?: string // rang et place, siège
  ref?: string // numéro de réservation
  url?: string
  note?: string
  /** Match ou événement perso déjà dans l'agenda : le billet s'y accroche et suit sa date */
  eventId?: string
  /** Temps de trajet, en minutes */
  travel?: number
}

/** Sondage « On se voit quand ? » : `id` = lien secret */
export interface PollSlot { start: string; end: string } // ISO
export interface Poll {
  id: string
  title: string
  slots: PollSlot[]
  createdAt: string // AAAA-MM-JJ
  /** Date retenue (rang dans `slots`) */
  chosen?: number
}

/** Plat habituel : ses ingrédients partent dans les courses */
export interface Dish { id: string; name: string; items: string[] }

export interface Outcome { score?: [number, number]; podium?: string[] }
/** Prono d'un match du PSG (score) ou d'un GP de F1 (podium) */
export interface Prediction extends Outcome {
  id: string // id de l'événement sportif
  kind: 'psg' | 'gp'
  title: string
  start: string // ISO
  /** Vrai résultat, copié ici dès qu'il est connu (les calendriers changent de saison) */
  result?: Outcome
}

export interface ShopItem { id: string; name: string; done?: boolean }

/** Ville de la météo */
export interface City { name: string; lat: number; lon: number }

export interface Layout { hide: string[]; order: string[]; sections: SectionId[] }

export interface MusicAccount { user: string }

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
  wears: Wear[]
  /** Tenue du jour : AAAA-MM-JJ → ids joints par « + » (même format que perfumeLog) */
  wearLog: Record<string, string>
  /** Compliments reçus sur le parfum : AAAA-MM-JJ → combien */
  compliments: Record<string, number>
  places: Place[]
  chores: Chore[]
  papers: Paper[]
  gifts: Gift[]
  debts: Debt[]
  shopping: ShopItem[]
  wishes: Wish[]
  trips: Trip[]
  dishes: Dish[]
  predictions: Prediction[]
  tickets: Ticket[]
  polls: Poll[]
  /** Menu : AAAA-MM-JJ → ids des plats */
  menu: Record<string, string[]>
  /** Trophées débloqués : id → jour ; `seen` = déjà fêté */
  trophies: Record<string, { at: string; seen?: boolean }>
  /** Défi pronos ouvert aux potes : matchs comptés à partir de ce jour */
  challenge?: { since: string }
  /** Dernier bilan de l'année regardé (l'accueil ne le propose plus) */
  yearSeen?: number
  /** Un mot par jour : AAAA-MM-JJ → une phrase */
  diary: Record<string, string>
  /** Mode sans spoil (absent = coupé) ; `seen` : matchs et courses dont tu as voulu voir le résultat */
  spoil?: { seen: string[] }
  /** Achats habituels : nom → nombre de fois acheté */
  usuals: Record<string, number>
  city?: City
  /** Compte où lire les écoutes (`src/music.ts`) */
  listenbrainz?: MusicAccount
  /** Affichage choisi : cartes de l'accueil masquées et leur ordre (`src/homeCards.ts`), sections masquées */
  layout?: Layout
  /** Couleurs de l'app (`src/livery.ts`) ; absent = Paddock */
  livery?: string
  /** « Ta story du jour » : ce que tu as décoché (`src/story.ts`) */
  story?: { hide: string[] }
  /** Plafond de dépenses par mois : catégorie → euros */
  limits: Record<string, number>
  /** Meilleur départ au jeu des 5 feux (ms) */
  reaction?: number
  work: WorkSettings
  /** Partage occupé/libre : id du lien secret et clé du propriétaire (gardée ici seulement) */
  share?: { id: string; owner: string; nickname?: string; note?: string; /** RDV supprimés ici, à annuler chez la personne */ cancel?: string[] }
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
  trip?: string // voyage auquel la dépense appartient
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
  f1?: { season: string; round?: string; drivers: StatRow[]; teams: StatRow[]; /** Noms des pilotes engagés (connus avant la 1re course, contrairement au classement) */ grid?: string[] }
  motogp?: { season: number; riders: StatRow[]; teams: StatRow[]; constructors: StatRow[] }
  foot?: {
    ligue1?: StatTableRow[]; ldc?: StatTableRow[]; ldcTree?: CupRound[]; cdf?: CupRound[]
    /** `years` : bilan par année civile, matchs officiels, saison passée comprise */
    psg?: { years?: Record<string, { v: number; n: number; d: number; gf: number; ga: number }>; form: PsgGame[]; stats: { joues: number; v: number; n: number; d: number; bp: number; bc: number; cleanSheets: number } }
    buteurs?: { name: string; team?: string; v: number }[]
  }
  news?: { title: string; link: string; source: string; date: string }[]
}


export type DayStatus = 'bureau' | 'tt' | 'conge' | 'rtt'
export type Leave = 'conge' | 'rtt'
/** Ce qui est noté pour un jour : la même chose toute la journée, ou « matin/après-midi » dès qu'une moitié est posée */
export type DayMark = DayStatus | `${DayStatus}/${Leave}` | `${Leave}/${DayStatus}`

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
  days: Record<string, Exclude<DayMark, 'bureau'>>
  /** Compteurs déjà recalés sur les chiffres donnés le 29 décembre 2026 (`recount`, src/work.ts) */
  recount?: true
  meetings: WorkMeeting[]
  /** Congés payés : solde connu à une date, puis +perMonth au 1er de chaque mois suivant */
  cp: { base: number; baseDate: string; perMonth: number }
  /** RTT : quota annuel ; `taken` déjà pris au `baseDate` (année de baseDate) */
  /** RTT : perMonth acquis au début de chaque mois, remis à zéro au 1er janvier ; `taken` déjà pris au `baseDate` (année de baseDate) */
  rtt: { perMonth: number; taken: number; baseDate: string }
}

