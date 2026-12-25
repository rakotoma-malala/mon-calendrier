// ---------------------------------------------------------------------------
// L'ouverture d'une section et de Rétro : un très grand mot, son objet, et ce que ça veut dire. Tiré des données, jamais inventé :
// rien à dire = l'objet seul et la phrase du Garage (`tileOf`). Règles pures, testées (`src/decor/decor.test.ts`).
// ---------------------------------------------------------------------------
import { isPlan, type Agenda, type AgendaItem } from '../agenda'
import { bottleOf } from '../art/flacon'
import { dailyLeft, euros0, monthSummary } from '../budget/logic'
import { addDays, dayKey, keyToDate } from '../dates'
import { currentResin, RESIN_MAX } from '../genshin/routine'
import { psgResult } from '../monthRecap'
import { reminders } from '../pense'
import { frequency, wornOn } from '../perfumes/log'
import { findEvent } from '../repeat'
import { countOf } from '../wardrobe'
import { isPsg } from '../special'
import { gives } from '../spoil'
import { tally } from '../tasks'
import { tileOf } from '../tiles'
import { leaveBalances } from '../work'
import type { AppData, SectionId, SportEvent, StatsFile } from '../types'
import type { ObjectId } from './meshes'
import { bare } from '../sections'
import { lotOf } from './scene'

export interface Hero { object: ObjectId; word: string; title: string; sub?: string }
export interface HeroState { data: AppData; sports: SportEvent[]; agenda: Pick<Agenda, 'upcoming'>; now: Date; stats?: StatsFile }

const s = (n: number) => (n > 1 ? 's' : '')
const num = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
const hour = (d: Date) => `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`
/** « aujourd'hui à 21:00 », « samedi 26 à 21:00 » */
function when(i: Pick<AgendaItem, 'start' | 'allDay'>, now: Date) {
  const d = new Date(i.start), same = dayKey(d) <= dayKey(now), time = i.allDay ? '' : ` à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
  const far = d.getTime() - now.getTime() > 25 * 86400e3
  return `${same ? 'aujourd’hui' : dayKey(d) === dayKey(addDays(now, 1)) ? 'demain' : d.toLocaleDateString('fr-FR', far ? { day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric' })}${time}`
}
const list = (l: string[], max = 3) => (l.length > max ? `${l.slice(0, max).join(', ')}…` : l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0])

type Said = Omit<Hero, 'object'> & { object?: ObjectId }
/** La prochaine course ou le prochain match : l'heure le jour même, sinon « J-3 » */
function next(items: AgendaItem[], now: Date): Said | undefined {
  const [i] = items
  if (!i) return undefined
  const d = new Date(i.start), days = Math.round((keyToDate(dayKey(d)).getTime() - keyToDate(dayKey(now)).getTime()) / 86400e3), w = when(i, now)
  return { word: days > 0 ? `J-${days}` : i.allDay ? 'Jour J' : hour(d), title: i.title, sub: [w.charAt(0).toUpperCase() + w.slice(1), i.bits?.competition ?? i.bits?.tag].filter(Boolean).join(', ') }
}

const SAID: Partial<Record<SectionId, (x: HeroState & { day: string; mine: AgendaItem[] }) => Said | undefined | false>> = {
  // Le classement trahirait un résultat caché (mode sans spoil)
  foot: ({ data, sports, stats, now, mine }) => {
    const table = stats?.foot?.ligue1, me = table?.find((r) => isPsg(r.team)), other = me && table!.find((r) => r.pos === (me.pos === 1 ? 2 : 1))
    if (!me?.j || !other || gives(sports, data.spoil, 'foot', now)) return next(mine, now)
    const gap = Math.abs(me.pts - other.pts), points = `${gap} point${s(gap)}`
    return { word: me.pos === 1 ? '1er' : `${me.pos}e`, title: me.pos === 1 ? 'Premier de Ligue 1' : `${me.pos}e de Ligue 1`, sub: !gap ? `À égalité avec ${other.team}` : me.pos === 1 ? `${points} d’avance sur ${other.team}` : `${points} de retard sur ${other.team}` }
  },
  esport: ({ mine }) => mine.length > 0 && { word: String(mine.length), title: `${mine.length} match${s(mine.length)} à venir`, sub: list([...new Set(mine.map((i) => i.bits?.tag).filter((t) => !!t))] as string[]) },
  moto: ({ mine, now }) => next(mine.filter((i) => !i.of), now),
  medias: ({ data }) => {
    const l = data.medias.filter((m) => m.status === 'en-cours'), all = (k: string) => l.every((m) => m.kind === k)
    return l.length > 0 && { word: String(l.length), title: `${l.length} ${all('serie') ? `série${s(l.length)}` : all('film') ? `film${s(l.length)}` : all('livre') ? `livre${s(l.length)}` : 'titres'} en cours`, sub: list(l.map((m) => m.title)) }
  },
  jeux: ({ data, now }) => {
    const r = currentResin(data.genshin.resin, now), fresh = data.genshin.resin && now.getTime() - new Date(data.genshin.resin.at).getTime() < 4 * 86400e3
    if (r && fresh) return { word: String(r.value), title: `${r.value} de résine`, sub: r.value >= RESIN_MAX ? 'Pleine' : `Pleine ${when({ start: r.fullAt.toISOString() }, now)}` }
    const l = data.games.filter((g) => g.status === 'en-cours')
    return l.length > 0 && { word: String(l.length), title: `${l.length} jeu${l.length > 1 ? 'x' : ''} en cours`, sub: list(l.map((g) => g.title)) }
  },
  parfum: ({ data, day }) => {
    const own = data.perfumes.filter((p) => p.list === 'collection' && !p.finished), w = wornOn(data.perfumeLog, day), p = w?.length ? data.perfumes.find((x) => x.id === w[0]) : undefined
    const from = dayKey(addDays(keyToDate(day), -6)), days = p && frequency(data.perfumeLog, (d) => d >= from && d <= day).find((x) => x.id === p.id)?.count, title = `${own.length} parfum${s(own.length)}`
    if (p) return { object: bottleOf(p.brand), word: p.name, title, sub: `${p.name}, ${days! > 1 ? `${days} jours cette semaine` : 'aujourd’hui'}` }
    const top = frequency(data.perfumeLog).flatMap((x) => own.filter((o) => o.id === x.id))[0] ?? own[0]
    return own.length > 0 && { object: bottleOf(top.brand), word: String(own.length), title }
  },
  style: ({ data }) => {
    const count = (shoes: boolean) => data.wears.filter((w) => (w.kind === 'sneakers') === shoes).reduce((n, w) => n + countOf(w), 0), a = count(true), b = count(false)
    return a + b > 0 && { word: String(a + b), title: `${a + b} pièce${s(a + b)}`, sub: [a && `${a} paire${s(a)}`, b && `${b} vêtement${s(b)}`].filter(Boolean).join(' et ') }
  },
  lego: ({ data }) => {
    const todo = data.legos.filter((l) => l.status === 'a-construire' || l.status === 'en-cours').length, own = data.legos.filter((l) => l.status !== 'wishlist').length
    return own > 0 && { word: String(todo || own), title: todo ? `${todo} boîte${s(todo)} à construire` : 'Tout est construit', sub: `${own} dans la collection` }
  },
  budget: ({ data, day }) => {
    const m = monthSummary(day.slice(0, 7), data.transactions, data.recurrings, day), left = dailyLeft(m, day)
    if (left && left.left > 0) return { word: euros0(Math.floor(left.left)), title: 'Reste à dépenser', sub: `${euros0(Math.floor(left.perDay))} par jour d’ici fin du mois` }
    return m.depenses > 0 && { word: euros0(m.depenses), title: 'Dépensé ce mois', sub: left ? `${euros0(-left.left)} de trop d’ici fin du mois` : undefined }
  },
  // Un anniversaire n'est pas un moment prévu ; un rendez-vous qui revient ne compte qu'une fois
  sorties: ({ data, mine, now }) => {
    const seen = new Map<string, AgendaItem>()
    for (const i of mine) { const e = i.kind === 'perso' ? findEvent(data.events, i.id)?.event : undefined; if (e && !(e.repeat === 'an' && e.allDay) && !seen.has(e.id)) seen.set(e.id, i) }
    const n = seen.size, [first] = seen.values()
    return n > 0 && { word: String(n), title: `${n} moment${s(n)} à venir`, sub: `Le prochain ${when(first, now)}` }
  },
  travail: ({ data, day }) => {
    const rtt = leaveBalances(data.work, day).rtt.prevu, { todo } = tally(data.tasks, day)
    if (rtt > 0) return { word: num(rtt), title: `${num(rtt)} RTT à poser`, sub: 'Avant le 31 décembre' }
    return todo > 0 && { word: String(todo), title: `${todo} tâche${s(todo)} à faire` }
  },
  courses: ({ data }) => { const l = data.shopping.filter((x) => !x.done); return l.length > 0 && { word: String(l.length), title: `${l.length} chose${s(l.length)} à acheter`, sub: list(l.map((x) => x.name)) } },
  lieux: ({ data }) => { const l = data.places.filter((p) => p.status === 'a-tester'); return l.length > 0 && { word: String(l.length), title: `${l.length} adresse${s(l.length)} à essayer`, sub: list(l.map((p) => p.name).reverse()) } },
  pense: ({ data, day }) => { const l = reminders(data, day); return l.length > 0 && { word: String(l.length), title: bare(l[0].title), sub: l[0].detail } },
}

export function heroOf(id: SectionId, state: HeroState): Hero {
  const day = dayKey(state.now), mine = state.agenda.upcoming(state.now).filter((i) => i.section === id && i.kind !== 'cine')
  const said = SAID[id]?.({ ...state, day, mine }), object: ObjectId = id === 'parfum' ? 'fl_mfk' : (lotOf(id) as ObjectId)
  if (said) return { object, ...said, title: bare(said.title) }
  const t = tileOf(id, state)
  return { object, word: '', title: bare(t.main), sub: t.small }
}

/** Rétro : les sept derniers jours. Un sujet, le premier qui a quelque chose à dire */
export function retroHero({ data, sports, agenda, now }: Pick<HeroState, 'data' | 'sports' | 'now'> & { agenda: Pick<Agenda, 'items'> }): Hero {
  const day = dayKey(now), from = dayKey(addDays(now, -6)), during = (iso: string) => { const k = dayKey(new Date(iso)); return k >= from && k <= day }
  const psg = sports.filter((e) => e.section === 'foot' && during(e.start)).map(psgResult).filter((x) => !!x), of = (r: string) => psg.filter((x) => x.r === r).length
  if (psg.length) return { object: 'foot', word: String(psg.length), title: `${psg.length} match${s(psg.length)} cette semaine`, sub: ([['V', 'victoire'], ['N', 'nul'], ['D', 'défaite']] as const).flatMap(([k, l]) => (of(k) ? [`${of(k)} ${l}${s(of(k))}`] : [])).join(', ') }
  const done = data.tasks.filter((t) => t.done && t.date >= from && t.date <= day).length
  if (done) return { object: 'travail', word: String(done), title: `${done} tâche${s(done)} faite${s(done)}`, sub: 'Ces sept derniers jours' }
  const out = agenda.items.filter((i) => i.kind === 'perso' && i.section === 'sorties' && isPlan(i) && !i.allDay && during(i.start) && new Date(i.start) <= now).length
  if (out) return { object: 'perso', word: String(out), title: `${out} sortie${s(out)}`, sub: 'Ces sept derniers jours' }
  const [p] = frequency(data.perfumeLog, (d) => d >= from && d <= day), known = p && data.perfumes.find((x) => x.id === p.id)
  if (known) return { object: bottleOf(known.brand), word: String(p.count), title: known.name, sub: `${p.count} jour${s(p.count)} cette semaine` }
  return { object: 'goutte', word: '', title: 'Rien de noté cette semaine' }
}
