// Bilan d'un mois, calculé à partir de ce qui est noté dans l'app (rien n'est stocké en plus).
import type { AppData, SportEvent } from './types'
import { monthSummary } from './budget/logic'
import { dayInMonth, dayKey } from './dates'
import { complimentRank, frequency } from './perfumes/log'
import { expandRepeats } from './repeat'
import { isPsg } from './special'

/** Résultat vu du PSG d'après « Lens – PSG » et « 1–2 » */
export function psgResult(e: Pick<SportEvent, 'title' | 'result'>) {
  const s = e.result?.match(/^(\d+)\s*[–-]\s*(\d+)$/)
  if (!s || !isPsg(e.title)) return null
  const home = isPsg(e.title.split(/\s[–-]\s/)[0])
  const gf = +s[home ? 1 : 2], ga = +s[home ? 2 : 1]
  return { gf, ga, r: gf > ga ? 'V' as const : gf < ga ? 'D' as const : 'N' as const }
}

export function monthRecap(d: AppData, sports: SportEvent[], month: string, today: string) {
  const inMonth = (day?: string) => !!day?.startsWith(month)
  const [y, m] = month.split('-').map(Number)
  const end = dayInMonth(y, m - 1, 31)
  const money = monthSummary(month, d.transactions, d.recurrings, today)
  const prevMonth = dayInMonth(y, m - 2, 1).slice(0, 7)
  const before = monthSummary(prevMonth, d.transactions, d.recurrings, today).depenses
  const worn = frequency(d.perfumeLog, inMonth)
  const finished = d.medias.filter((x) => x.status === 'termine' && inMonth(x.finishedAt))
  const best = [...finished].filter((x) => x.rating).sort((a, b) => b.rating! - a.rating!)[0]
  const psg = sports.filter((e) => e.section === 'foot' && inMonth(dayKey(new Date(e.start)))).map(psgResult).filter((x) => !!x)
  const outings = expandRepeats(d.events, `${month}-01`, end < today ? end : today)
    .filter((e) => e.section === 'sorties' && !(e.repeat === 'an' && e.allDay) && inMonth(dayKey(new Date(e.start))) && dayKey(new Date(e.start)) <= today)
  const flattered = complimentRank(d.perfumeLog, Object.fromEntries(Object.entries(d.compliments).filter(([day]) => inMonth(day))))
  return {
    compliments: flattered[0] && { count: Object.entries(d.compliments).reduce((n, [day, c]) => n + (inMonth(day) ? c : 0), 0), top: d.perfumes.find((p) => p.id === flattered[0].id)?.name ?? '?' },
    places: d.places.filter((p) => p.status === 'fait' && inMonth(p.doneAt)).map((p) => p.name),
    perfume: worn[0] && { name: d.perfumes.find((p) => p.id === worn[0].id)?.name ?? '?', days: worn[0].count, different: worn.length },
    money: money.done.length ? { spent: money.depenses, before: before || undefined, top: money.categories[0] } : undefined,
    medias: { films: finished.filter((x) => x.kind === 'film').length, series: finished.filter((x) => x.kind === 'serie').length, livres: finished.filter((x) => x.kind === 'livre').length, best },
    games: d.games.filter((x) => x.status === 'termine' && inMonth(x.finishedAt)).map((x) => x.title),
    psg: psg.length ? { v: psg.filter((x) => x.r === 'V').length, n: psg.filter((x) => x.r === 'N').length, d: psg.filter((x) => x.r === 'D').length, gf: psg.reduce((n, x) => n + x.gf, 0), ga: psg.reduce((n, x) => n + x.ga, 0) } : undefined,
    outings: { total: outings.length, rdv: outings.filter((e) => e.rdv).length },
    tasks: d.tasks.filter((t) => t.done && inMonth(t.date)).length,
  }
}
export type MonthRecap = ReturnType<typeof monthRecap>
