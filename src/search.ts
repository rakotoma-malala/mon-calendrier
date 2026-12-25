// ---------------------------------------------------------------------------
// Recherche dans tout Paddock (sur le téléphone, rien n'est envoyé). Chaque mot tapé doit
// apparaître dans la ligne ; accents et majuscules ignorés.
// ---------------------------------------------------------------------------
import { buildAgenda } from './agenda'
import type { AppData, SportEvent } from './types'
import { findable, type Found } from './lists'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const rows = (d: AppData, sports: SportEvent[]): (Found & { more?: string })[] => [
  ...findable(d),
  ...Object.entries(d.diary).map(([day, text]) => ({ id: `mot-${day}`, section: 'pense' as const, sub: 'journal', title: `📝 ${text}`, detail: 'Mot du jour', date: day })),
  ...d.work.meetings.map((m) => ({ id: m.id, section: 'travail' as const, title: `👥 ${m.title}`, detail: 'Réunion récurrente' })),
  ...buildAgenda({ sports }).items.map((i) => ({ id: i.id, kind: i.kind, section: i.section, title: i.title, detail: i.detail, date: i.start, ...(i.veiled ? { veiled: i.veiled } : {}) })),
]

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
