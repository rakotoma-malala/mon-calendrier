// Priorités Genshin à règles fixes. Serveur Europe (UID commençant par 7) :
// réinitialisation quotidienne à 04:00 heure serveur (UTC+1), soit 03:00 UTC.
// À revérifier si HoYoverse change ces règles.

export const RESIN_MAX = 200
export const RESIN_MINUTES = 8 // 1 résine toutes les 8 min

export interface Chore { id: string; label: string; hint?: string }

export const DAILY: Chore[] = [
  { id: 'resine', label: 'Dépenser la résine', hint: 'Domaines d’artefacts ou de talents pour tes persos principaux. Ne la laisse jamais plafonner.' },
  { id: 'commissions', label: '4 commissions + récompense de Katheryne', hint: '60 primogemmes par jour, la source la plus rentable.' },
  { id: 'expeditions', label: 'Relancer les expéditions' },
  { id: 'theiere', label: 'Pièces du royaume (Théière de Sérénité)' },
]

export const WEEKLY: Chore[] = [
  { id: 'boss', label: '3 boss hebdomadaires à prix réduit', hint: 'Matériaux de talents de haut niveau. Se réinitialise le lundi.' },
  { id: 'reputation', label: 'Primes et requêtes de réputation' },
]

export const MONTHLY: (Chore & { resetDay: number })[] = [
  { id: 'abysses', label: 'Abysses spiralés', hint: 'Jusqu’à 800 primogemmes. Se réinitialise le 16.', resetDay: 16 },
  { id: 'theatre', label: 'Théâtre imaginaire', hint: 'Se réinitialise le 1er du mois.', resetDay: 1 },
  { id: 'paimon', label: 'Boutique de Paimon (poussière d’étoile)', hint: 'Fates et matériaux de talent : se réinitialise le 1er.', resetDay: 1 },
]

/** Date « de jeu » : on recule de 3 h UTC pour que le jour change à la réinitialisation */
const gameDate = (now = new Date()) => new Date(now.getTime() - 3 * 3600e3)
const ymd = (d: Date) => d.toISOString().slice(0, 10)

export function periodKeys(now = new Date()) {
  const g = gameDate(now)
  const monday = new Date(g)
  monday.setUTCDate(g.getUTCDate() - ((g.getUTCDay() + 6) % 7))
  const ym = (resetDay: number) => {
    const d = new Date(g)
    if (d.getUTCDate() < resetDay) d.setUTCMonth(d.getUTCMonth() - 1)
    return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}@${resetDay}`
  }
  return { day: `j:${ymd(g)}`, week: `s:${ymd(monday)}`, month: (resetDay: number) => `m:${ym(resetDay)}` }
}

/** Jours restants avant la prochaine réinitialisation mensuelle */
export function daysUntil(resetDay: number, now = new Date()) {
  const g = gameDate(now)
  const next = new Date(Date.UTC(g.getUTCFullYear(), g.getUTCMonth() + (g.getUTCDate() >= resetDay ? 1 : 0), resetDay))
  return Math.ceil((next.getTime() - g.getTime()) / 86400e3)
}

export function currentResin(r?: { value: number; at: string }, now = new Date()) {
  if (!r) return undefined
  const gained = Math.floor((now.getTime() - new Date(r.at).getTime()) / 60000 / RESIN_MINUTES)
  const value = Math.min(RESIN_MAX, r.value + gained)
  const fullAt = new Date(new Date(r.at).getTime() + (RESIN_MAX - r.value) * RESIN_MINUTES * 60000)
  return { value, fullAt }
}
