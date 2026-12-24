// ---------------------------------------------------------------------------
// Recherche dans tout Paddock (sur le téléphone, rien n'est envoyé). Chaque mot tapé doit
// apparaître dans la ligne ; accents et majuscules ignorés.
// ---------------------------------------------------------------------------
import type { AppData, SectionId, SportEvent } from './types'
import { euros } from './budget/logic'
import { repeatLabel } from './repeat'

export interface Found {
  id: string
  section: SectionId
  title: string
  detail?: string
  /** Date de la ligne (AAAA-MM-JJ…), pour l'affichage et le tri */
  date?: string
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const join = (...p: (string | false | undefined)[]) => p.filter(Boolean).join(' · ') || undefined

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
