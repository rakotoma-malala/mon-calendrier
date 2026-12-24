import type { PlaceKind } from './types'

export const PLACE_KINDS: Record<PlaceKind, [emoji: string, label: string]> = {
  resto: ['🍽️', 'Resto'], cafe: ['☕', 'Café, brunch'], bar: ['🍻', 'Bar'], sortie: ['🎟️', 'Autre sortie'],
}
/** Recherche dans Plans : ouverte seulement quand tu touches le lien */
export const mapsUrl = (p: { name: string; where?: string }) => `https://maps.apple.com/?q=${encodeURIComponent([p.name, p.where].filter(Boolean).join(' '))}`
