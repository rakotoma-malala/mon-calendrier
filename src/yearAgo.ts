// « Il y a un an » : ce qui était noté ce jour-là (parfum, tenue, sorties, films, matchs pronostiqués…). Règles testées.
// Tant qu'il n'y a pas un an de notes, on remonte à 6 mois, 3 mois ou 1 mois.
import type { AppData } from './types'
import { dayInMonth, dayKey } from './dates'
import { dishesOn } from './menu'
import { wornOn } from './perfumes/log'
import { expandRepeats } from './repeat'
import { wearName } from './wardrobe'

export interface Memory { icon: string; text: string }
export interface Souvenir { day: string; label: string; facts: Memory[] }

const names = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ' et $1')
/** Ce qui est noté pour un jour, le plus parlant d'abord */
export function factsOf(d: AppData, day: string): Memory[] {
  const on = (iso: string) => dayKey(new Date(iso)) === day
  const perfumes = (wornOn(d.perfumeLog, day) ?? []).map((id) => d.perfumes.find((p) => p.id === id)?.name).filter((x) => !!x) as string[]
  const wears = (wornOn(d.wearLog, day) ?? []).map((id) => d.wears.find((w) => w.id === id)).filter((x) => !!x).map((w) => wearName(w))
  const trip = d.trips.find((t) => t.from <= day && t.to >= day)
  const dishes = dishesOn(d.menu, d.dishes, day).map((x) => x.name)
  const compliments = d.compliments[day] ?? 0
  return [
    ...(d.diary[day] ? [{ icon: '📝', text: `« ${d.diary[day]} »` }] : []),
    ...(trip ? [{ icon: '🧳', text: `En voyage : ${trip.name}` }] : []),
    ...expandRepeats(d.events, day, day).filter((e) => e.section === 'sorties' && !(e.repeat === 'an' && e.allDay) && on(e.start)).map((e) => ({ icon: '📍', text: e.title })),
    ...d.places.filter((p) => p.status === 'fait' && p.doneAt === day).map((p) => ({ icon: '🍽️', text: `Tu testais ${p.name}${p.rating ? ` ${'★'.repeat(p.rating)}` : ''}` })),
    ...d.predictions.filter((p) => on(p.start) && p.result).map((p) => ({ icon: p.kind === 'psg' ? '⚽' : '🏎️', text: p.result!.score ? `${p.title.replace(/\s[–-]\s/, ` ${p.result!.score.join('–')} `)}` : `${p.title} : ${p.result!.podium?.[0]}` })),
    ...d.medias.filter((m) => m.status === 'termine' && m.finishedAt === day).map((m) => ({ icon: { film: '🎬', serie: '📺', livre: '📖' }[m.kind], text: `Tu finissais ${m.title}${m.rating ? ` ${'★'.repeat(m.rating)}` : ''}` })),
    ...d.games.filter((g) => g.status === 'termine' && g.finishedAt === day).map((g) => ({ icon: '🕹️', text: `Tu finissais ${g.title}` })),
    ...(perfumes.length ? [{ icon: '🌸', text: `Tu portais ${names(perfumes)}${compliments ? ` (${compliments} compliment${compliments > 1 ? 's' : ''})` : ''}` }] : []),
    ...(wears.length ? [{ icon: '👟', text: names(wears) }] : []),
    ...(dishes.length ? [{ icon: '🍝', text: `Au menu : ${names(dishes)}` }] : []),
  ]
}

export function yearAgo(d: AppData, today: string): Souvenir | undefined {
  const [y, m, n] = today.split('-').map(Number)
  const back = (months: number) => dayInMonth(y, m - 1 - months, n)
  const tries: [string, string][] = [[back(12), 'Il y a un an'], [back(24), 'Il y a deux ans'], [back(36), 'Il y a trois ans'], [back(6), 'Il y a six mois'], [back(3), 'Il y a trois mois'], [back(1), 'Il y a un mois']]
  for (const [day, label] of tries) {
    const facts = factsOf(d, day)
    if (facts.length) return { day, label, facts }
  }
  return undefined
}
