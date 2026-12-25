// ---------------------------------------------------------------------------
// Recherche dans tout Paddock (sur le téléphone, rien n'est envoyé). Chaque mot tapé doit
// apparaître dans la ligne ; accents et majuscules ignorés.
// ---------------------------------------------------------------------------
import type { AppData, SectionId, SportEvent } from './types'
import { euros } from './budget/logic'
import { repeatLabel } from './repeat'
import { ticketDetail } from './tickets'
import { countOf, wearName } from './wardrobe'

export interface Found {
  id: string
  section: SectionId
  /** Onglet de la section où se trouve la ligne */
  sub?: string
  title: string
  detail?: string
  /** Date de la ligne (AAAA-MM-JJ…), pour l'affichage et le tri */
  date?: string
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const join = (...p: (string | false | 0 | undefined)[]) => p.filter(Boolean).join(' · ') || undefined

function* rows(d: AppData, sports: SportEvent[]): Generator<Found & { more?: string }> {
  for (const e of d.events) yield { id: e.id, section: e.section, title: e.title, detail: join(e.repeat && `🔁 ${repeatLabel(e)}`, e.note), date: e.start }
  for (const t of d.tasks) yield { id: t.id, section: 'travail', title: `${t.done ? '✅' : '⬜'} ${t.text}`, detail: t.note, date: t.date }
  for (const m of d.work.meetings) yield { id: m.id, section: 'travail', title: `👥 ${m.title}`, detail: 'Réunion récurrente' }
  for (const t of d.transactions) if (!t.ignored) yield { id: t.id, section: 'budget', title: t.label, detail: join(`${t.kind === 'revenu' ? '+' : '−'}${euros(t.amount)}`, t.category, t.note), date: t.date }
  for (const r of d.recurrings) yield { id: r.id, section: 'budget', title: `🔁 ${r.label}`, detail: join(euros(r.amount), r.category, r.note) }
  for (const p of d.perfumes) yield { id: p.id, section: 'parfum', title: p.name, detail: join(p.brand, p.list === 'wishlist' && 'wishlist', p.finished && 'fini'), more: [p.notes.top, p.notes.heart, p.notes.base, p.perfumers].join(' ') }
  for (const m of d.medias) yield { id: m.id, section: 'medias', title: m.title, detail: join(m.year ? String(m.year) : undefined, m.progress, m.review) }
  for (const g of d.games) yield { id: g.id, section: 'jeux', title: g.title, detail: join(g.platform, g.progress, g.review) }
  for (const l of d.legos) yield { id: l.id, section: 'lego', title: l.name, detail: join(l.setNumber && `#${l.setNumber}`, l.theme, l.note) }
  for (const w of d.wears) yield { id: w.id, section: 'style', title: wearName(w), detail: join(w.brand, countOf(w) > 1 && `${countOf(w)} exemplaires`) }
  for (const p of d.places) yield { id: p.id, section: 'lieux', title: p.name, detail: join(p.where, p.status === 'fait' ? 'déjà fait' : 'à tester', p.review) }
  for (const c of d.chores) yield { id: c.id, section: 'pense', sub: 'refaire', title: `⏳ ${c.name}`, detail: 'Dernière fois', date: c.done.at(-1) }
  for (const p of d.papers) yield { id: `paper-${p.id}`, section: 'pense', sub: 'papiers', title: `📄 ${p.name}`, detail: p.note, date: p.due }
  for (const g of d.gifts) yield { id: g.id, section: 'pense', sub: 'cadeaux', title: `🎁 ${g.idea}`, detail: join(`pour ${g.who}`, g.givenAt && 'offert') }
  for (const x of d.debts) yield { id: x.id, section: 'pense', sub: 'dettes', title: `🤝 ${x.who}`, detail: join(`${x.mine ? 'tu dois' : 'te doit'} ${euros(x.amount)}`, x.what, x.settledAt && 'remboursé'), date: x.date }
  for (const w of d.wishes) yield { id: w.id, section: 'pense', sub: 'envies', title: `💭 ${w.name}`, detail: join(w.price && euros(w.price), w.decided === 'achete' ? 'acheté' : w.decided && 'plus envie'), date: w.addedAt }
  for (const t of d.trips) yield { id: t.id, section: 'pense', sub: 'valises', title: `🧳 ${t.name}`, detail: 'Valise', date: t.from, more: t.items.map((x) => x.name).join(' ') }
  for (const t of d.tickets) yield { id: `ticket-${t.id}`, section: 'pense', sub: 'billets', title: `🎟️ ${t.name}`, detail: ticketDetail(t), date: t.day }
  for (const x of d.dishes) yield { id: x.id, section: 'courses', title: `🍝 ${x.name}`, detail: x.items.join(', ') }
  for (const s of d.shopping) yield { id: s.id, section: 'courses', title: s.name, detail: 'Liste de courses' }
  for (const s of sports) yield { id: s.id, section: s.section, title: s.title, detail: join(s.tag, s.competition, s.result), date: s.start }
}

/** Résultats, les plus proches d'abord : titre qui commence par la recherche, puis date la plus proche de `now` */
export function searchAll(d: AppData, sports: SportEvent[], text: string, now = new Date(), max = 40): Found[] {
  const q = plain(text).trim()
  if (q.length < 2) return []
  const words = q.split(/\s+/)
  const gap = (f: Found) => (f.date ? Math.abs(new Date(f.date).getTime() - now.getTime()) : 0)
  const out: { f: Found; starts: boolean; inTitle: boolean }[] = []
  for (const { more, ...f } of rows(d, sports)) {
    const title = plain(f.title).replace(/^[^\p{L}\p{N}]+/u, '')
    const hay = `${title} ${plain(f.detail ?? '')} ${plain(more ?? '')}`
    if (words.every((w) => hay.includes(w))) out.push({ f, starts: title.startsWith(q), inTitle: words.every((w) => title.includes(w)) })
  }
  return out.sort((a, b) => +b.starts - +a.starts || +b.inTitle - +a.inTitle || gap(a.f) - gap(b.f)).slice(0, max).map((x) => x.f)
}
