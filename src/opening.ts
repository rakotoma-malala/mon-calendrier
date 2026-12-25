// ---------------------------------------------------------------------------
// Toucher une ligne (agenda, accueil, semaine, recherche) : la seule règle qui dit ce qui s'ouvre. Pure, testée.
// `ItemEditor` l'applique ; un écran passe la ligne à `tap` et ne décide rien.
// ---------------------------------------------------------------------------
import type { AgendaItem, ItemKind } from './agenda'
import type { SectionId } from './types'

/** Une ligne de l'agenda, ou un résultat de recherche (sans nature : une fiche rangée dans sa section) */
export type Touched = Pick<AgendaItem, 'id' | 'section'> & { kind?: ItemKind; start?: string; /** Onglet de la section */ sub?: string; /** Résultat caché : la fiche du match propose de le voir */ veiled?: true }
export type Opening = { to: 'fiche'; id: string } | { to: 'match'; id: string } | { to: 'section'; section: SectionId; sub?: string }

const FICHE: ItemKind[] = ['perso', 'tache', 'reunion', 'papier', 'billet']

export function opening(i: Touched, now = new Date()): Opening | undefined {
  if (i.kind === 'presence') return undefined // journée type, congé, férié : un fond, rien à ouvrir
  if (i.kind && FICHE.includes(i.kind)) return { to: 'fiche', id: i.id }
  if (i.kind === 'match' && (i.veiled || (i.start && new Date(i.start) > now))) return { to: 'match', id: i.id }
  return { to: 'section', section: i.section, sub: i.kind === 'cine' ? 'cine' : i.sub }
}
