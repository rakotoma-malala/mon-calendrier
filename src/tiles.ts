// ---------------------------------------------------------------------------
// Onglet Sections : ce que dit la tuile de chacune, à partir des données. Règles pures, testées ;
// l'affichage est dans src/pages/Sections.tsx. Section absente de `TILES` = son prochain événement.
// ---------------------------------------------------------------------------
import type { Agenda, AgendaItem } from './agenda'
import { dailyLeft, euros0, monthSummary } from './budget/logic'
import { dayKey } from './dates'
import { reminders } from './pense'
import { isBack, shelfOf } from './progress'
import { bySequel } from './sequels'
import { wornOn } from './perfumes/log'
import { tally } from './tasks'
import type { AppData, SectionId } from './types'

export interface Tile {
  main: string
  small?: string
  /** Rien à dire : texte grisé */
  empty?: boolean
  /** Barre de progression, de 0 à 1 */
  progress?: number
}
interface State { data: AppData; agenda: Pick<Agenda, 'upcoming'>; now: Date; day: string }
const none = (main: string): Tile => ({ main, empty: true })

const when = (i: AgendaItem, now: Date) => {
  const d = new Date(i.start), time = !i.allDay && d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  // Commencé un jour d'avant et pas fini : « Aujourd’hui », sans l'heure du premier jour
  if (dayKey(d) < dayKey(now)) return 'Aujourd’hui'
  return dayKey(d) === dayKey(now) ? ['Aujourd’hui', time].filter(Boolean).join(' ') : [d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }), time].filter(Boolean).join(' · ')
}

const TILES: Partial<Record<SectionId, (s: State) => Tile>> = {
  travail: ({ data, day }) => {
    const { total, todo } = tally(data.tasks, day)
    return total ? { main: `${total - todo}/${total} tâches`, progress: (total - todo) / total } : { main: 'Aucune tâche' }
  },
  parfum: ({ data, day }) => {
    const w = wornOn(data.perfumeLog, day), l = (w ?? []).flatMap((id) => data.perfumes.find((p) => p.id === id) ?? [])
    return l.length ? { main: l.map((p) => p.name).join(' + '), small: l.length > 1 ? '🧪 layering' : l[0].brand } : none(w?.length === 0 ? 'Aucun aujourd’hui' : 'Pas encore choisi')
  },
  // Même calcul que la page Budget : réel à ce jour (les lignes futures sont du prévu)
  budget: ({ data, day }) => {
    const m = monthSummary(day.slice(0, 7), data.transactions, data.recurrings, day), left = dailyLeft(m, day)
    return m.done.length ? { main: euros0(m.revenus - m.depenses), small: left && left.left > 0 ? `${euros0(Math.floor(left.perDay))} par jour d’ici fin du mois` : `${euros0(m.depenses)} dépensés ce mois` } : none('Rien ce mois')
  },
  courses: ({ data }) => {
    const l = data.shopping.filter((x) => !x.done)
    return l.length ? { main: `${l.length} à acheter`, small: l.slice(0, 3).map((x) => x.name).join(', ') } : none('Rien à acheter')
  },
  pense: ({ data, day }) => {
    const [r] = reminders(data, day)
    return r ? { main: r.title, small: r.detail } : none('Rien à ne pas oublier')
  },
  lieux: ({ data }) => {
    const l = data.places.filter((p) => p.status === 'a-tester')
    return l.length ? { main: `${l.length} à tester`, small: l.at(-1)!.name } : none('Aucun lieu à tester')
  },
  style: ({ data, day }) => {
    const l = (wornOn(data.wearLog, day) ?? []).flatMap((id) => data.wears.find((w) => w.id === id)?.name ?? [])
    return l.length ? { main: l.join(' + ') } : none(data.wears.length ? 'Pas encore noté' : 'Aucune pièce')
  },
  lego: ({ data }) => {
    const l = data.legos.filter((x) => x.status === 'a-construire' || x.status === 'en-cours')
    return l.length ? { main: `${l.length} à construire`, small: (l.find((x) => x.status === 'en-cours') ?? l[0]).name } : none(data.legos.length ? 'Tout est construit' : 'Aucun set')
  },
  medias: ({ data, day }) => {
    const [m, ...more] = data.medias.filter((x) => x.status === 'en-cours')
    if (m) return { main: m.title, small: [m.progress, more.length > 0 && `+${more.length}`].filter(Boolean).join(' · ') }
    const [s] = data.medias.filter((x) => shelfOf(x) === 'attente').sort(bySequel(day))
    return s ? { main: s.title, small: isBack(s, day) ? 'La suite est sortie' : 'En attente de la suite' } : none('Rien en cours')
  },
}

export function tileOf(id: SectionId, s: Omit<State, 'day'>): Tile {
  const own = TILES[id]
  if (own) return own({ ...s, day: dayKey(s.now) })
  const next = s.agenda.upcoming(s.now).find((i) => i.section === id)
  return next ? { main: next.title, small: when(next, s.now) } : none('Rien de prévu')
}
