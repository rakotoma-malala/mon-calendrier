// ---------------------------------------------------------------------------
// Voyage : la valise (liste proposée selon le nombre de jours et le temps qu'il fera, réutilisable), et ce qui va
// avec (programme, billets, dépenses). Règles pures, testées.
// ---------------------------------------------------------------------------
import type { Agenda, AgendaItem } from './agenda'
import type { Climate, PackItem, Transaction, Trip } from './types'
import { daysBetween, since } from './dates'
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

// --- La page d'un voyage : tout ce qui le concerne, au même endroit ---------------------------

/** Voyage en cours ce jour-là */
export const tripOn = (trips: Trip[], day: string) => trips.find((t) => t.from <= day && t.to >= day)

/** « J-12 », « Jour 2 sur 5 », « Revenu il y a 3 jours » */
export function tripWhen(t: Pick<Trip, 'from' | 'to'>, day: string): { phase: 'avant' | 'pendant' | 'apres'; label: string } {
  if (day < t.from) { const n = daysBetween(day, t.from); return { phase: 'avant', label: n === 1 ? 'Départ demain' : `Départ dans ${n} jours` } }
  if (day > t.to) return { phase: 'apres', label: `Retour ${since(t.to, day)}` }
  return { phase: 'pendant', label: day === t.from ? 'Départ aujourd’hui' : `Jour ${daysBetween(t.from, day) + 1} sur ${tripDays(t)}` }
}

/** Dépenses du voyage, les plus récentes d'abord ; `perDay` : seulement une fois rentré, sinon le chiffre bouge tout le temps */
export function tripMoney(t: Trip, transactions: Transaction[], day: string) {
  const list = transactions.filter((x) => x.trip === t.id && !x.ignored && x.kind === 'depense').sort((a, b) => b.date.localeCompare(a.date))
  const total = list.reduce((n, x) => n + x.amount, 0)
  return { list, total, perDay: day > t.to && tripDays(t) > 1 ? total / tripDays(t) : undefined }
}

/** Rendez-vous, billets et matchs où tu vas, du départ au retour, une fois chacun */
export function tripPlans(t: Pick<Trip, 'from' | 'to'>, agenda: Pick<Agenda, 'days'>): AgendaItem[] {
  const all = agenda.days(t.from, tripDays(t)).flatMap((d) => d.day.all).filter((i) => i.kind === 'perso' || i.kind === 'billet' || (i.kind === 'match' && i.dispo))
  return [...new Map(all.map((i) => [i.id, i])).values()].sort((a, b) => a.start.localeCompare(b.start))
}
