import type { Recurring, Transaction, TxKind } from '../types'
import { dayInMonth as key } from '../dates'

export const EXPENSE_CATEGORIES = [
  '🏠 Logement', '🧾 Factures', '🛒 Courses', '🍽️ Restaurants', '🚗 Transport', '📱 Abonnements',
  '🎉 Sorties', '🛍️ Shopping', '🌸 Parfums', '🧱 Lego', '🕹️ Jeux vidéo', '💊 Santé', '✈️ Voyages', '🎁 Cadeaux', '💰 Épargne', '📦 Autre',
]
export const INCOME_SOURCES = ['💼 Salaire', '⭐ Prime', '🧑‍💻 Freelance', '🔁 Remboursement', '🎁 Cadeau', '📈 Placements', '📦 Autre']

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

/** Coût sur un an ; dates au choix : celles des 12 prochains mois */
export const yearly = (r: Recurring, today: string) =>
  (r.frequency === 'dates' ? r.amount * (r.dates ?? []).filter((d) => d >= today && d < `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`).length : monthly(r) * 12)
export const SUBSCRIPTIONS = '📱 Abonnements'
/** Abonnements en cours, du plus cher au moins cher sur l'année */
export const subscriptions = (recs: Recurring[], today: string) =>
  recs.filter((r) => r.kind === 'depense' && r.category === SUBSCRIPTIONS && (!r.end || r.end >= today)).map((r) => ({ r, year: yearly(r, today) })).sort((a, b) => b.year - a.year)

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

/**
 * Ce qu'il reste à dépenser par jour, aujourd'hui compris, pour finir le mois à zéro : revenus du mois (reçus et
 * prévus) moins dépenses (faites et prévues). null sans revenu connu : le chiffre ne voudrait rien dire.
 */
export function dailyLeft(m: { revenus: number; revPrevu: number; soldeFin: number }, today: string) {
  if (m.revenus + m.revPrevu <= 0) return null
  const [y, mo, d] = today.split('-').map(Number)
  const days = new Date(y, mo, 0).getDate() - d + 1
  return { perDay: m.soldeFin / days, days, left: m.soldeFin }
}

/** « 12,50 » → 12.5 ; illisible → 0 */
export const parseAmount = (s: string) => Math.abs(Number(s.replace(/\s/g, '').replace(',', '.'))) || 0

/** Montant sans centimes, pour les moyennes et les bilans */
export const euros0 = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** Plafond d'une catégorie : part utilisée, et couleur à partir de 80 % */
export function limitState(spent: number, limit: number) {
  const share = limit > 0 ? spent / limit : 1
  return { share, over: Math.max(0, spent - limit), level: share > 1 ? 'over' as const : share >= 0.8 ? 'near' as const : 'ok' as const }
}

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()

/** Mots-clés → catégorie de dépense (la première qui correspond gagne) */
const EXPENSE_HINTS: [RegExp, string][] = [
  [/loyer|charges? copro|assurance hab|apl/, '🏠 Logement'],
  [/edf|engie|electricite|gaz|eau\b|internet|box|free|sfr|orange|bouygues|forfait|impot|taxe/, '🧾 Factures'],
  [/netflix|spotify|deezer|disney|prime video|canal|dazn|apple (music|tv|one)|icloud|youtube premium|abonnement|game pass|ps plus|crunchyroll/, '📱 Abonnements'],
  [/carrefour|leclerc|auchan|lidl|aldi|monoprix|franprix|intermarche|casino|picard|courses|super ?u|naturalia|biocoop/, '🛒 Courses'],
  [/kebab|tacos|sushi|pizza|burger|mcdo|mac ?do|mc ?donald|kfc|resto|restaurant|brasserie|uber ?eats|deliveroo|boulangerie|cafe|starbucks|dejeuner|diner|brunch|bubble tea|poke/, '🍽️ Restaurants'],
  [/uber(?! ?eats)|taxi|bolt|navigo|ratp|sncf|train|essence|carburant|parking|peage|metro|bus|velib|lime/, '🚗 Transport'],
  [/avion|vol |airbnb|hotel|booking|voyage|vacances|valise/, '✈️ Voyages'],
  [/parfum|sephora|nocibe|eau de|extrait|kurkdjian|ex nihilo|byredo|diptyque|louis vuitton|lv |goldfield/, '🌸 Parfums'],
  [/lego/, '🧱 Lego'],
  [/steam|playstation|ps5|nintendo|switch|xbox|jeu video|epic games|riot|valorant|genshin|fnac/, '🕹️ Jeux vidéo'],
  [/pharmacie|medecin|docteur|dentiste|mutuelle|ophtalmo|kine|sante|doliprane/, '💊 Santé'],
  [/cadeau|anniv|noel/, '🎁 Cadeaux'],
  [/livret|epargne|pea|assurance vie/, '💰 Épargne'],
  [/cine|cinema|ugc|pathe|mk2|bar\b|verre|biere|soiree|concert|boite|bowling|karting|match|place |billet|ticket|apero/, '🎉 Sorties'],
  [/zara|h ?& ?m|uniqlo|nike|adidas|vetement|chaussure|amazon|shein|zalando|vinted|shopping/, '🛍️ Shopping'],
]
const INCOME_HINTS: [RegExp, string][] = [
  [/salaire|paie|paye/, '💼 Salaire'],
  [/prime|bonus|interessement|participation/, '⭐ Prime'],
  [/freelance|facture|mission|client/, '🧑‍💻 Freelance'],
  [/rembours|lydia|pay ?pal|wero/, '🔁 Remboursement'],
  [/cadeau|anniv|noel/, '🎁 Cadeau'],
  [/dividende|interet|placement|crypto|bourse/, '📈 Placements'],
]

/**
 * Catégorie devinée d'après le nom : d'abord ce que tu as déjà choisi pour le même nom, sinon des mots-clés.
 * null si rien ne correspond.
 */
export function guessCategory(label: string, kind: TxKind, history: Pick<Transaction, 'label' | 'kind' | 'category'>[]): string | null {
  const l = plain(label)
  if (l.length < 2) return null
  const past = [...history].reverse().find((t) => t.kind === kind && plain(t.label) === l)
  if (past) return past.category
  for (const [re, c] of kind === 'depense' ? EXPENSE_HINTS : INCOME_HINTS) if (re.test(l)) return c
  return null
}
