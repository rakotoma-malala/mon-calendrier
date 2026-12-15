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

export interface LabelGroup { key: string; label: string; total: number; items: Transaction[] }

/** Regroupe les lignes de même nom (sans tenir compte des majuscules/accents/espaces), plus gros total d'abord */
export function groupByLabel(list: Transaction[]): LabelGroup[] {
  const groups = new Map<string, LabelGroup>()
  for (const t of [...list].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = t.label.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
    const g = groups.get(key) ?? { key, label: t.label, total: 0, items: [] }
    g.total += t.amount
    g.items.push(t)
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => b.total - a.total)
}

/**
 * Le mois `month` (AAAA-MM) vu le jour `today` : réel (déjà passé) et prévu (lignes datées dans le futur
 * + échéances récurrentes pas encore créées), solde de fin de mois, dépenses réelles par catégorie.
 */
export function monthSummary(month: string, txs: Transaction[], recs: Recurring[], today: string) {
  const inMonth = txs.filter((t) => !t.ignored && t.date.startsWith(month))
  const done = inMonth.filter((t) => t.date <= today)
  const plannedTx = inMonth.filter((t) => t.date > today)
  const upcoming = upcomingOccurrences(recs, txs, today, `${month}-31`).filter(({ date }) => date.startsWith(month) && date > today)
  const total = (list: Transaction[], k: Transaction['kind']) => list.filter((t) => t.kind === k).reduce((n, t) => n + t.amount, 0)
  const planned = (k: Transaction['kind']) => total(plannedTx, k) + upcoming.filter(({ r }) => r.kind === k).reduce((n, { r }) => n + r.amount, 0)
  const revenus = total(done, 'revenu'), depenses = total(done, 'depense')
  const revPrevu = planned('revenu'), depPrevu = planned('depense')
  const spent = done.filter((t) => t.kind === 'depense')
  const categories = [...new Set(spent.map((t) => t.category))]
    .map((name) => { const list = spent.filter((t) => t.category === name); return { name, total: total(list, 'depense'), groups: groupByLabel(list) } })
    .sort((a, b) => b.total - a.total)
  return {
    inMonth, done, plannedTx, upcoming,
    revenus, depenses, revPrevu, depPrevu,
    soldeFin: revenus + revPrevu - depenses - depPrevu,
    categories,
    /** Jours (du plus récent) qui ont des lignes réelles */
    days: [...new Set(done.map((t) => t.date))].sort().reverse(),
  }
}
