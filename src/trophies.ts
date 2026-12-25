// ---------------------------------------------------------------------------
// Trophées : calculés à partir de ce qui est déjà noté. Un nouveau trophée = une ligne dans TROPHIES.
// Une fois débloqué il le reste (`AppData.trophies`), même si une fiche est supprimée ensuite.
// ---------------------------------------------------------------------------
import { useEffect } from 'react'
import { useToday } from './clock'
import { useStore } from './store'
import { addDays, dayKey, daysBetween, keyToDate } from './dates'
import { monthSummary } from './budget/logic'
import { frequency, topLayerings, wornOn, type Log } from './perfumes/log'
import { verdict } from './predictions'
import type { AppData } from './types'
import { holidayOf, isWorkday } from './work'

export interface Trophy {
  id: string
  icon: string
  name: string
  what: string
  goal: number
  value: (d: AppData, day: string) => number
  /** Ce qu'il faut faire reste caché tant qu'il n'est pas débloqué */
  secret?: boolean
}

/** Plus longue suite de jours d'affilée qui passent le test */
function streak(days: string[], ok: (day: string, before?: string) => boolean = () => true) {
  let best = 0, cur = 0, last: string | undefined
  for (const day of [...days].sort()) {
    const next = last !== undefined && daysBetween(last, day) === 1
    cur = !ok(day, next ? last : undefined) ? 0 : next && cur ? cur + 1 : 1
    best = Math.max(best, cur)
    last = day
  }
  return best
}
const scented = (log: Log) => Object.keys(log).filter((d) => wornOn(log, d)?.length)
const topShoes = (d: AppData) => frequency(d.wearLog).find((x) => d.wears.some((w) => w.id === x.id && w.kind === 'sneakers'))?.count ?? 0
const goodPicks = (d: AppData) => d.predictions.filter((p) => (verdict(p)?.points ?? 0) > 0).length
const exact = (d: AppData) => d.predictions.filter((p) => { const v = verdict(p); return v && v.points === v.max }).length
const built = (d: AppData) => d.legos.filter((l) => l.status === 'construit' || l.status === 'range')

/** Fériés prolongés par au moins un jour posé, collé au repos (4 jours ou plus) */
export function bridgesTaken(d: AppData, day: string) {
  const off = (k: string) => !isWorkday(k) || d.work.days[k] === 'conge' || d.work.days[k] === 'rtt'
  const step = (k: string, n: number) => dayKey(addDays(keyToDate(k), n))
  const seen = new Set<string>()
  for (const [k, s] of Object.entries(d.work.days)) {
    if (s === 'tt' || k > day || !isWorkday(k)) continue
    let a = k, b = k
    while (off(step(a, -1))) a = step(a, -1)
    while (off(step(b, 1))) b = step(b, 1)
    let holiday = false
    for (let x = a; x <= b; x = step(x, 1)) if (holidayOf(x) && keyToDate(x).getDay() % 6) holiday = true
    if (holiday && daysBetween(a, b) >= 3) seen.add(a)
  }
  return seen.size
}
/** Mois terminés où il est rentré plus d'argent qu'il n'en est sorti */
function goodMonths(d: AppData, day: string) {
  const months = [...new Set(d.transactions.map((t) => t.date.slice(0, 7)))].filter((m) => m < day.slice(0, 7))
  return months.filter((m) => { const s = monthSummary(m, d.transactions, d.recurrings, day); return s.revenus > 0 && s.revenus > s.depenses }).length
}

export const TROPHIES: Trophy[] = [
  { id: 'devin', icon: '🔮', name: 'Madame Irma', what: '10 pronos qui rapportent des points', goal: 10, value: goodPicks },
  { id: 'exact', icon: '🎯', name: 'Dans le mille', what: 'Un score exact ou un podium parfait', goal: 1, value: exact },
  { id: 'exact5', icon: '📐', name: 'Tu as vu le futur', what: '5 scores exacts ou podiums parfaits', goal: 5, value: exact },
  { id: 'parfum7', icon: '🌸', name: 'Toujours parfumé', what: '7 jours de parfum d’affilée', goal: 7, value: (d) => streak(scented(d.perfumeLog)) },
  { id: 'parfum30', icon: '👃', name: 'On te sent arriver', what: '30 jours de parfum d’affilée', goal: 30, value: (d) => streak(scented(d.perfumeLog)) },
  { id: 'layering', icon: '🧪', name: 'Petit chimiste', what: '10 mélanges de parfums différents', goal: 10, value: (d) => topLayerings(d.perfumeLog).length },
  { id: 'compliments', icon: '💬', name: 'Tu sens trop bon', what: '10 compliments sur ton parfum', goal: 10, value: (d) => Object.values(d.compliments).reduce((n, x) => n + x, 0) },
  { id: 'collection', icon: '🧴', name: 'Parfumerie privée', what: '30 parfums dans ta collection', goal: 30, value: (d) => d.perfumes.filter((p) => p.list === 'collection' && !p.finished).length },
  { id: 'flacon', icon: '🫙', name: 'Jusqu’à la dernière goutte', what: 'Finir un flacon', goal: 1, value: (d) => d.perfumes.filter((p) => p.finished).length },
  { id: 'paire50', icon: '👟', name: 'Semelles fumantes', what: 'La même paire portée 50 fois', goal: 50, value: topShoes },
  { id: 'dressing', icon: '🧥', name: 'Le dressing déborde', what: '40 pièces dans ta garde-robe', goal: 40, value: (d) => d.wears.length },
  { id: 'lego5', icon: '🧱', name: 'Chef de chantier', what: '5 Lego construits', goal: 5, value: (d) => built(d).length },
  { id: 'briques', icon: '🏗️', name: 'Dix mille briques', what: '10 000 pièces de Lego posées', goal: 10_000, value: (d) => built(d).reduce((n, l) => n + (l.pieces ?? 0), 0) },
  { id: 'ecrans', icon: '🍿', name: 'Pop-corn à vie', what: '25 films ou séries terminés', goal: 25, value: (d) => d.medias.filter((m) => (m.status === 'termine' || m.finishedAt) && m.kind !== 'livre').length },
  { id: 'livres', icon: '📚', name: 'Rat de bibliothèque', what: '5 livres terminés', goal: 5, value: (d) => d.medias.filter((m) => m.status === 'termine' && m.kind === 'livre').length },
  { id: 'jeux', icon: '🕹️', name: 'Générique de fin', what: '5 jeux terminés', goal: 5, value: (d) => d.games.filter((g) => g.status === 'termine').length },
  { id: 'restos', icon: '🍽️', name: 'Guide Michelin', what: '10 adresses notées', goal: 10, value: (d) => d.places.filter((p) => p.status === 'fait' && p.rating).length },
  { id: 'taches', icon: '✅', name: 'Employé du mois', what: '100 tâches terminées', goal: 100, value: (d) => d.tasks.filter((t) => t.done).length },
  { id: 'ponts', icon: '🌉', name: 'Ingénieur des ponts', what: '3 ponts pris autour d’un férié', goal: 3, value: bridgesTaken },
  { id: 'budget', icon: '💰', name: 'Dans le vert', what: '3 mois finis avec plus de rentrées que de dépenses', goal: 3, value: goodMonths },
  { id: 'volonte', icon: '🙅', name: 'Volonté de fer', what: '5 envies d’achat laissées passer', goal: 5, value: (d) => d.wishes.filter((w) => w.decided === 'non').length },
  { id: 'cadeaux', icon: '🎁', name: 'Père Noël', what: '5 cadeaux offerts', goal: 5, value: (d) => d.gifts.filter((g) => g.givenAt).length },
  { id: 'valise', icon: '🧳', name: 'Rien oublié', what: 'Une valise cochée jusqu’au bout', goal: 1, value: (d) => d.trips.filter((t) => t.items.length > 0 && t.items.every((x) => x.done)).length },
  { id: 'journal', icon: '📝', name: 'Cher journal', what: '30 journées racontées en un mot', goal: 30, value: (d) => Object.keys(d.diary).length },
  { id: 'reflexes', icon: '🚦', name: 'Pole position', what: 'Partir en moins de 250 ms au jeu des feux', goal: 1, value: (d) => (d.reaction && d.reaction < 250 ? 1 : 0) },
  { id: 'fidele', icon: '💍', name: 'Relation exclusive', what: 'Le même parfum 7 jours d’affilée', goal: 7, secret: true, value: (d) => Math.max(0, ...frequency(d.perfumeLog).filter((x) => x.count >= 2).map((x) => streak(Object.keys(d.perfumeLog).filter((k) => wornOn(d.perfumeLog, k)?.includes(x.id))))) },
  { id: 'cameleon', icon: '🦎', name: 'Caméléon', what: '7 jours, 7 parfums différents', goal: 7, secret: true, value: (d) => { let best = 0, run: string[] = [], last = ''; for (const k of scented(d.perfumeLog).sort()) { const id = d.perfumeLog[k]; run = last && daysBetween(last, k) === 1 ? [...run.slice(run.indexOf(id) + 1), id] : [id]; last = k; best = Math.max(best, run.length) } return best } },
  { id: 'noel', icon: '🎄', name: 'Même à Noël', what: 'Noter ton parfum un 25 décembre', goal: 1, secret: true, value: (d) => scented(d.perfumeLog).filter((k) => k.endsWith('-12-25')).length },
]

export interface TrophyState { t: Trophy; value: number; at?: string }
export const trophyStates = (d: AppData, day: string): TrophyState[] => TROPHIES.map((t) => ({ t, value: Math.min(t.goal, t.value(d, day)), at: d.trophies[t.id]?.at }))
/** Atteints mais pas encore rangés dans la vitrine */
export const newTrophies = (d: AppData, day: string) => TROPHIES.filter((t) => !d.trophies[t.id] && t.value(d, day) >= t.goal).map((t) => t.id)
/** Rangés, mais pas encore fêtés */
export const toCelebrate = (d: AppData) => TROPHIES.filter((t) => d.trophies[t.id] && !d.trophies[t.id].seen)

/** Débloque les trophées dès qu'ils sont atteints (monté une fois, dans Paddock.tsx) */
export function TrophyUpkeep() {
  const { data, update } = useStore()
  const day = useToday()
  useEffect(() => {
    const t = setTimeout(() => {
      const got = newTrophies(data, day)
      if (got.length) update((d) => ({ ...d, trophies: { ...Object.fromEntries(got.map((id) => [id, { at: day }])), ...d.trophies } }))
    }, 800)
    return () => clearTimeout(t)
  }, [data, day, update])
  return null
}
