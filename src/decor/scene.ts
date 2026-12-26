// ---------------------------------------------------------------------------
// Ce que montre le décor : une scène par écran, et l'objet en chrome d'une ligne de l'agenda. Règles pures, testées
// (`src/decor/decor.test.ts`) ; mise en mouvement : `stage.ts`.
// ---------------------------------------------------------------------------
import type { AgendaItem } from '../agenda'
import { countdown } from '../pages/home/shared'
import { SECTIONS } from '../sections'
import type { SectionId } from '../types'
import { LOTS } from './city'
import type { ObjectId } from './meshes'

/** Le grand mot : fixe, ou un compte à rebours jusqu'à cette heure (en ms) */
export type Word = string | { until: number }
export type Scene =
  /** Accueil, Rétro : un objet au milieu de l'eau, un très grand mot derrière */
  | { kind: 'objet'; object: ObjectId; word?: Word }
  /** Journée, Calendrier : le ciel seul. `veil` : assombri derrière le texte (0 à 1) ; `horizon` : hauteur de l'eau, depuis le bas */
  | { kind: 'ciel'; veil?: number; horizon?: number }
  /** Garage : la ville ; un quartier par section affichée */
  | { kind: 'ville'; lots: string[] }
  /** Une section : la caméra plonge vers son quartier, son objet sort de l'eau */
  | { kind: 'section'; lot: string; object: ObjectId; word?: Word }

/** Le quartier d'une section, dans la ville (« Perso » s'appelle encore `sorties` dans les données) */
export const lotOf = (id: SectionId) => (id === 'sorties' ? 'perso' : id)
export const cityLots = (shown: SectionId[]) => [...shown.map(lotOf), ...(shown.length === SECTIONS.length ? ['chantier'] : [])].filter((l) => LOTS[l])

/** Dernière heure : les secondes défilent (« 47:12 ») ; avant, comme partout (« 2h10 », « J-3 ») */
export function wordOf(w: Word | undefined, now: number): string {
  if (w === undefined || typeof w === 'string') return w ?? ''
  const s = Math.max(0, Math.ceil((w.until - now) / 1000))
  return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : countdown(new Date(w.until), new Date(now))
}

const HINTS: [RegExp, ObjectId][] = [
  [/d[iî]ner|d[ée]jeuner|resto|brunch|\bcaf[ée]|verre|ap[ée]ro|\bbar\b|pizz|sushi/i, 'lieux'],
  [/cin[ée]|\bfilm|th[ée][âa]tre|s[ée]rie/i, 'medias'],
  [/\bfoot|\bfive\b|\bpsg\b|stade/i, 'foot'],
  [/karting|grand prix|\bgp\b|circuit/i, 'moto'],
  [/shopping|march[ée]|\bcourses\b/i, 'courses'],
]
/** L'objet d'une ligne de l'agenda : celui de sa section ; un rendez-vous perso peut en dire plus dans son titre */
export function objectOf(i: Pick<AgendaItem, 'section' | 'title' | 'kind'>): ObjectId {
  if (i.section === 'parfum') return 'fl_mfk'
  if (i.section === 'sorties') return HINTS.find(([re]) => re.test(i.title))?.[1] ?? 'perso'
  return i.section
}
