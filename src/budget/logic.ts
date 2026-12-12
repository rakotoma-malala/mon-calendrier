import type { Recurring, Transaction } from '../types'

export const EXPENSE_CATEGORIES = [
  '🏠 Logement', '🧾 Factures', '🛒 Courses', '🍽️ Restaurants', '🚗 Transport', '📱 Abonnements',
  '🎉 Sorties', '🛍️ Shopping', '🌸 Parfums', '🧱 Lego', '🕹️ Jeux vidéo', '💊 Santé', '✈️ Voyages', '🎁 Cadeaux', '💰 Épargne', '📦 Autre',
]
export const INCOME_SOURCES = ['💼 Salaire', '⭐ Prime', '🧑‍💻 Freelance', '🔁 Remboursement', '🎁 Cadeau', '📈 Placements', '📦 Autre']

const pad = (n: number) => String(n).padStart(2, '0')
const key = (y: number, m: number, d: number) => {
  // m peut dépasser 11 (mois suivants) : on normalise, puis on borne au dernier jour du mois (31 → 30/28…)
  const first = new Date(y, m, 1)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(Math.min(d, last))}`
}

/** Toutes les échéances d'une récurrence entre start et `until` (inclus) */
export function occurrences(r: Recurring, until: string): string[] {
  const [y, m, d] = r.start.split('-').map(Number)
  const stop = r.end && r.end < until ? r.end : until
  if (r.frequency === 'dates') return [...new Set(r.dates ?? [])].filter((x) => x && x <= stop).sort()
  const out: string[] = []
  for (let i = 0; i < 2000; i++) {
    let k: string
    if (r.frequency === 'mensuel' && r.rule && r.rule !== 'jour') {
      const last = new Date(y, m + i, 0) // dernier jour du mois (m - 1 + i)
      if (r.rule === 'dernier-ouvre') while (last.getDay() === 0 || last.getDay() === 6) last.setDate(last.getDate() - 1)
      k = key(last.getFullYear(), last.getMonth(), last.getDate())
      if (k < r.start) continue
    } else if (r.frequency === 'mensuel') k = key(y, m - 1 + i, d)
    else if (r.frequency === 'annuel') k = key(y + i, m - 1, d)
    else { const t = new Date(y, m - 1, d + 7 * i); k = key(t.getFullYear(), t.getMonth(), t.getDate()) }
    if (k > stop) break
    out.push(k)
  }
  return out
}

/** Crée les transactions des récurrences arrivées à échéance (une seule fois chacune) */
export function materialize(recurrings: Recurring[], txs: Transaction[], today: string, uid: () => string): Transaction[] {
  const have = new Set(txs.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${t.dueDate ?? t.date}`))
  const added: Transaction[] = []
  for (const r of recurrings) {
    for (const date of occurrences(r, today)) {
      if (have.has(`${r.id}|${date}`)) continue
      added.push({ id: uid(), date, dueDate: date, kind: r.kind, amount: r.amount, label: r.label, category: r.category, recurringId: r.id })
    }
  }
  return added
}

/** Montant mensuel équivalent (pour le total des récurrences) */
export const monthly = (r: Recurring) => (r.frequency === 'dates' ? 0 : r.frequency === 'mensuel' ? r.amount : r.frequency === 'annuel' ? r.amount / 12 : (r.amount * 52) / 12)

export const euros = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

/** Échéances futures pas encore inscrites (pour le calendrier et « à venir ») */
export function upcomingOccurrences(recurrings: Recurring[], txs: Transaction[], from: string, until: string) {
  const have = new Set(txs.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${t.dueDate ?? t.date}`))
  return recurrings.flatMap((r) => occurrences(r, until).filter((d) => d >= from && !have.has(`${r.id}|${d}`)).map((date) => ({ r, date })))
}
