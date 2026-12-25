// Bilans d'un mois et d'une année, calculés à partir de ce qui est noté dans l'app (rien n'est stocké en plus).
import type { AppData, SportEvent, StatsFile, Wear } from './types'
import { monthSummary } from './budget/logic'
import { dayInMonth, dayKey } from './dates'
import { complimentRank, frequency, type Log } from './perfumes/log'
import { expandRepeats } from './repeat'
import { tally } from './predictions'
import { someWords, wordsOf } from './diary'
import { isPsg } from './special'
import { wearName } from './wardrobe'

/** Résultat vu du PSG d'après « Lens – PSG » et « 1–2 » */
export function psgResult(e: Pick<SportEvent, 'title' | 'result'>) {
  const s = e.result?.match(/^(\d+)\s*[–-]\s*(\d+)$/)
  if (!s || !isPsg(e.title)) return null
  const home = isPsg(e.title.split(/\s[–-]\s/)[0])
  const gf = +s[home ? 1 : 2], ga = +s[home ? 2 : 1]
  return { gf, ga, r: gf > ga ? 'V' as const : gf < ga ? 'D' as const : 'N' as const }
}

/** Tout sauf le budget, sur une période : « 2026-12 » ou « 2026 » (début de la date) */
function recapOf(d: AppData, sports: SportEvent[], period: string, from: string, end: string, today: string) {
  const during = (day?: string) => !!day?.startsWith(period)
  const worn = frequency(d.perfumeLog, during)
  const finished = d.medias.filter((x) => during(x.finishedAt)) // une série reprise depuis a bien été finie
  const best = [...finished].filter((x) => x.rating).sort((a, b) => b.rating! - a.rating!)[0]
  const psg = sports.filter((e) => e.section === 'foot' && during(dayKey(new Date(e.start)))).map(psgResult).filter((x) => !!x)
  const outings = expandRepeats(d.events, from, end < today ? end : today)
    .filter((e) => e.section === 'sorties' && !(e.repeat === 'an' && e.allDay) && during(dayKey(new Date(e.start))) && dayKey(new Date(e.start)) <= today)
  const flattered = complimentRank(d.perfumeLog, Object.fromEntries(Object.entries(d.compliments).filter(([day]) => during(day))))
  return {
    compliments: flattered[0] && { count: Object.entries(d.compliments).reduce((n, [day, c]) => n + (during(day) ? c : 0), 0), top: d.perfumes.find((p) => p.id === flattered[0].id)?.name ?? '?' },
    places: d.places.filter((p) => p.status === 'fait' && during(p.doneAt)).map((p) => p.name),
    perfume: worn[0] && { name: d.perfumes.find((p) => p.id === worn[0].id)?.name ?? '?', days: worn[0].count, different: worn.length },
    medias: { films: finished.filter((x) => x.kind === 'film').length, series: finished.filter((x) => x.kind === 'serie').length, livres: finished.filter((x) => x.kind === 'livre').length, best },
    games: d.games.filter((x) => x.status === 'termine' && during(x.finishedAt)).map((x) => x.title),
    psg: psg.length ? { v: psg.filter((x) => x.r === 'V').length, n: psg.filter((x) => x.r === 'N').length, d: psg.filter((x) => x.r === 'D').length, gf: psg.reduce((n, x) => n + x.gf, 0), ga: psg.reduce((n, x) => n + x.ga, 0) } : undefined,
    outings: { total: outings.length, rdv: outings.filter((e) => e.rdv).length },
    tasks: d.tasks.filter((t) => t.done && during(t.date)).length,
    words: { count: wordsOf(d.diary, period).length, some: someWords(d.diary, period) },
  }
}

export function monthRecap(d: AppData, sports: SportEvent[], month: string, today: string) {
  const [y, m] = month.split('-').map(Number)
  const money = monthSummary(month, d.transactions, d.recurrings, today)
  const before = monthSummary(dayInMonth(y, m - 2, 1).slice(0, 7), d.transactions, d.recurrings, today).depenses
  return {
    ...recapOf(d, sports, month, `${month}-01`, dayInMonth(y, m - 1, 31), today),
    money: money.done.length ? { spent: money.depenses, before: before || undefined, top: money.categories[0] } : undefined,
  }
}
export type MonthRecap = ReturnType<typeof monthRecap>

const mostWorn = (wears: Wear[], log: Log, year: string) => {
  const top = frequency(log, (day) => day.startsWith(year)).find((x) => wears.some((w) => w.id === x.id))
  return top && { name: wearName(wears.find((w) => w.id === top.id)!), days: top.count }
}

/** `psgYears` : bilan officiel par année (stats.json) ; le calendrier seul ne couvre que la saison en cours */
export function yearRecap(d: AppData, sports: SportEvent[], year: number, today: string, psgYears?: NonNullable<NonNullable<StatsFile['foot']>['psg']>['years']) {
  const y = String(year)
  const base = recapOf(d, sports, y, `${y}-01-01`, `${y}-12-31`, today)
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= today.slice(0, 7))
    .map((month) => ({ month, s: monthSummary(month, d.transactions, d.recurrings, today) })).filter((x) => x.s.depenses > 0)
  const spent = months.reduce((n, x) => n + x.s.depenses, 0), worst = [...months].sort((a, b) => b.s.depenses - a.s.depenses)[0]
  const cats = new Map<string, number>()
  for (const { s } of months) for (const c of s.categories) cats.set(c.name, (cats.get(c.name) ?? 0) + c.total)
  const top = [...cats].sort((a, b) => b[1] - a[1])[0]
  const pronos = tally(d.predictions.filter((p) => p.start.startsWith(y)))
  return {
    ...base, psg: psgYears?.[y] ?? undefined,
    shoes: mostWorn(d.wears.filter((w) => w.kind === 'sneakers'), d.wearLog, y),
    piece: mostWorn(d.wears.filter((w) => w.kind !== 'sneakers'), d.wearLog, y),
    money: worst && { spent, months: months.length, worst: { month: worst.month, spent: worst.s.depenses }, top: { name: top[0], total: top[1] } },
    pronos: pronos.played ? pronos : undefined,
  }
}
export type YearRecap = ReturnType<typeof yearRecap>

/** Année à raconter ce jour-là : celle qui finit, ou celle d'avant en janvier */
export const yearToTell = (day: string) => Number(day.slice(0, 4)) - (day.slice(5, 7) === '01' ? 1 : 0)
/** Proposé sur l'accueil du 20 décembre au 10 janvier */
export const yearSeason = (day: string) => day.slice(5) >= '12-20' || day.slice(5) <= '01-10'
