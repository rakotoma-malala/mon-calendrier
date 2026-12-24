// ---------------------------------------------------------------------------
// Valise : liste proposée selon le nombre de jours et le temps qu'il fera, réutilisable. Règles pures, testées.
// ---------------------------------------------------------------------------
import type { Climate, PackItem, Trip } from './types'
import { daysBetween } from './dates'
import type { Weather } from './weather'

export const CLIMATES: [Climate, string][] = [['chaud', '☀️ Chaud'], ['doux', '🌤️ Doux'], ['froid', '❄️ Froid']]
export const tripDays = (t: Pick<Trip, 'from' | 'to'>) => daysBetween(t.from, t.to) + 1

const some = (n: number, one: string, many: string) => (n > 1 ? `${n} ${many}` : one)

export function packing({ days, climate, rain }: { days: number; climate: Climate; rain?: boolean }): string[] {
  // Au-delà de 8 jours, on lave sur place
  const n = Math.min(Math.max(days, 1), 8), third = Math.ceil(n / 3), half = Math.ceil(n / 2)
  return [
    some(n, 'Sous-vêtements', 'sous-vêtements'), some(n, 'Chaussettes', 'paires de chaussettes'),
    ...(climate === 'froid' ? [some(half, 'T-shirt', 't-shirts'), some(half, 'Pull', 'pulls')] : [some(n, 'T-shirt', 't-shirts')]),
    ...(climate === 'chaud' ? [some(half, 'Short', 'shorts'), 'Pantalon'] : [some(third, 'Pantalon', 'pantalons')]),
    ...(climate === 'chaud' ? ['Maillot de bain', 'Lunettes de soleil', 'Crème solaire', 'Casquette'] : climate === 'doux' ? ['Pull', 'Veste'] : ['Manteau', 'Bonnet et gants', 'Écharpe']),
    ...(rain ? ['Parapluie ou k-way'] : []), ...(days > 1 ? ['Pyjama'] : []),
    'Brosse à dents et dentifrice', 'Déodorant', 'Parfum (petit format)', ...(days > 3 ? ['Médicaments'] : []),
    'Chargeur', 'Écouteurs', 'Papiers d’identité', 'Carte bancaire', 'Billets',
  ]
}
const items = (names: string[], makeId: () => string): PackItem[] => names.map((name) => ({ id: makeId(), name }))
export const newItems = (t: Pick<Trip, 'from' | 'to' | 'climate' | 'rain'>, makeId: () => string) => items(packing({ ...t, days: tripDays(t) }), makeId)

const bare = (name: string) => name.replace(/^\d+ /, '').toLowerCase()
/** Refaire une valise : ta liste d'avant (ajouts et retraits compris), décochée, quantités recalées sur la durée */
export function reuse(old: Trip, days: number, makeId: () => string): PackItem[] {
  const now = packing({ ...old, days })
  return items(old.items.map((x) => (/^\d/.test(x.name) && now.find((n) => bare(n) === bare(x.name))) || x.name), makeId)
}
/** Jours ou temps changés : ce qui est coché ou ajouté à la main reste, le reste suit la nouvelle liste */
export function refit(t: Trip, before: Trip, makeId: () => string): PackItem[] {
  const old = packing({ ...before, days: tripDays(before) }), now = packing({ ...t, days: tripDays(t) })
  const mine = t.items.filter((x) => x.done || !old.includes(x.name)), dropped = old.filter((n) => !before.items.some((x) => x.name === n))
  return [...mine, ...items(now.filter((n) => !dropped.includes(n) && !mine.some((x) => bare(x.name) === bare(n))), makeId)]
}

/** Temps qu'il fera sur place, si la prévision couvre au moins un jour du séjour */
export function tripClimate(w: Weather, t: Pick<Trip, 'from' | 'to'>): { climate: Climate; rain: boolean; max: number; days: number } | undefined {
  const l = w.days.filter((d) => d.day >= t.from && d.day <= t.to)
  if (!l.length) return undefined
  const max = l.reduce((n, d) => n + d.max, 0) / l.length
  return { max: Math.round(max), days: l.length, climate: max >= 23 ? 'chaud' : max <= 13 ? 'froid' : 'doux', rain: l.some((d) => d.rain >= 50) }
}
