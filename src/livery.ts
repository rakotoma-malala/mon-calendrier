// ---------------------------------------------------------------------------
// La livrée : les couleurs de l'app, comme celles d'une F1. Une livrée = quelques couleurs, le reste est calculé pour
// rester lisible en clair et en sombre (testé). Appliquée à tout Paddock par `LiveryUpkeep` ; jamais aux pages publiques.
// ---------------------------------------------------------------------------
import { INK, PAPER, until } from './color'

export interface Livery {
  id: string; name: string
  /** Fond des panneaux (texte blanc dessus) */ night: string
  /** Liseré, « maintenant », icône active */ brand: string
  /** La voiture : carrosserie, ailerons, filets */ body: string; trim: string; line: string
}
export const LIVERIES: Livery[] = [
  { id: 'paddock', name: 'Paddock', night: '#10131f', brand: '#d8121f', body: '#d8121f', trim: '#1c2030', line: '#ffffff' },
  { id: 'psg', name: 'PSG', night: '#001a4d', brand: '#d8121f', body: '#0f3a9e', trim: '#d8121f', line: '#ffffff' },
  { id: 'ferrari', name: 'Rouge Ferrari', night: '#a30711', brand: '#d40000', body: '#e00a14', trim: '#23181a', line: '#ffd93b' },
  { id: 'kc', name: 'Bleu KC', night: '#07123f', brand: '#1668f0', body: '#1668f0', trim: '#07123f', line: '#5fdcff' },
  { id: 'lv', name: 'Marron LV', night: '#3a2216', brand: '#95622f', body: '#8a5631', trim: '#4a2c1c', line: '#dcb568' },
  { id: 'mat', name: 'Noir mat', night: '#17181b', brand: '#5d636e', body: '#33363d', trim: '#1c1e23', line: '#8c929d' },
  { id: 'papaye', name: 'Papaye', night: '#8a3200', brand: '#c94f00', body: '#ff8000', trim: '#1c2030', line: '#4cc4ff' },
  { id: 'argent', name: 'Flèche d’argent', night: '#13302e', brand: '#00857a', body: '#c3c9cf', trim: '#10201f', line: '#d5dadc' },
  { id: 'rose', name: 'Rose', night: '#5c1240', brand: '#cf2a74', body: '#ef5a9b', trim: '#5c1240', line: '#ffc4dd' },
]
export const liveryOf = (id?: string): Livery => LIVERIES.find((l) => l.id === id) ?? LIVERIES[0]

const LIGHT_BG = '#f3f4f7', DARK_BG = '#101218', DARK_CARD = '#1f232d'
/** Variables posées sur la page : `-l` en clair, `-d` en sombre (lues par `:root` dans index.css) */
export function liveryVars(l: Livery): Record<string, string> {
  if (l.id === 'paddock') return {}
  // Boutons principaux : la carrosserie en clair, une version claire de la voiture en sombre
  return {
    '--night': l.night,
    '--brand': l.brand,
    '--brand-ink-l': until(l.brand, LIGHT_BG, INK),
    '--brand-ink-d': until(l.brand, DARK_CARD, PAPER, 4.8),
    '--main-l': l.night, '--main-ink-l': PAPER,
    '--main-d': until(l.body, DARK_BG, PAPER, 8), '--main-ink-d': DARK_BG,
  }
}
export const LIVERY_KEYS = ['--night', '--brand', '--brand-ink-l', '--brand-ink-d', '--main-l', '--main-ink-l', '--main-d', '--main-ink-d']

/** Les trois couleurs d'une livrée, en pastille */
export const paintOf = (l: Livery) => `linear-gradient(115deg, ${l.body} 46%, ${l.line} 46% 56%, ${l.trim} 56%)`
