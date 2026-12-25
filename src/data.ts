// ---------------------------------------------------------------------------
// Données perso : forme vide, et remise au propre de tout ce qui entre dans l'app (stockage du
// téléphone, fichier importé). Une date ou une heure invalide ferait planter tous les écrans qui
// la lisent : elle est réparée ici, une fois pour toutes, sans jamais jeter la ligne.
// ---------------------------------------------------------------------------
import type { AppData, Climate, TicketKind, WearKind } from './types'
import { dayKey } from './dates'
import { normalizeWork } from './work'
import { REPEATS } from './repeat'
import { PLACE_KINDS } from './places'

export const emptyData = (): AppData => ({
  version: 1, events: [], tasks: [], medias: [], games: [], genshin: { checks: {} }, perfumes: [], perfumeLog: {},
  legos: [], transactions: [], recurrings: [], limits: {}, wears: [], wearLog: {}, compliments: {}, places: [], chores: [], papers: [], gifts: [],
  debts: [], shopping: [], wishes: [], trips: [], dishes: [], predictions: [], tickets: [], polls: [], menu: {}, trophies: {}, usuals: {}, work: normalizeWork(undefined),
})

/** AAAA-MM-JJ qui existe vraiment */
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayKey(new Date(`${s}T12:00`)) === s
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s))

type Row = { id: string }
const rows = <T extends Row>(x: unknown): T[] =>
  Array.isArray(x) ? x.filter((r) => r && typeof r === 'object' && typeof r.id === 'string') : []
const WEARS: unknown[] = ['sneakers', 'veste', 'haut', 'bas', 'accessoire'] satisfies WearKind[]
const CLIMATES: unknown[] = ['chaud', 'doux', 'froid'] satisfies Climate[]
const TICKETS: unknown[] = ['match', 'concert', 'train', 'avion', 'autre'] satisfies TicketKind[]
/** Dictionnaire dont on ne garde que les bonnes lignes */
const dict = <V>(x: unknown, ok: (k: string, v: unknown) => boolean) =>
  Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {}).filter(([k, v]) => ok(k, v))) as Record<string, V>
const positive = (v: unknown): v is number => typeof v === 'number' && v > 0 && Number.isFinite(v)
const time = (s: unknown) => (isTime(s) ? s : undefined)

/** Données complètes et sûres à afficher. Lève une erreur si ce n'est pas une sauvegarde de Paddock. */
export function normalizeData(raw: unknown, today = dayKey(new Date())): AppData {
  if (!raw || typeof raw !== 'object' || (raw as AppData).version !== 1) throw new Error('Fichier invalide')
  const j = raw as Partial<AppData>
  const day = (s: unknown) => (isDay(s) ? s : today)
  return {
    ...emptyData(), ...j, version: 1,
    events: rows<AppData['events'][number]>(j.events).map((e) => ({
      ...e, title: e.title ?? '', start: isIso(e.start) ? e.start : new Date(`${today}T12:00`).toISOString(), end: isIso(e.end) ? e.end : undefined,
      ...(e.repeat ? { repeat: e.repeat in REPEATS ? e.repeat : undefined, repeatUntil: isDay(e.repeatUntil) ? e.repeatUntil : undefined, skip: (e.skip ?? []).filter(isDay), born: Number.isInteger(e.born) ? e.born : undefined } : {}),
    })),
    tasks: rows<AppData['tasks'][number]>(j.tasks).map((t) => ({ ...t, text: t.text ?? '', date: day(t.date), start: time(t.start), end: time(t.end) })),
    transactions: rows<AppData['transactions'][number]>(j.transactions).map((t) => ({ ...t, label: t.label ?? '', date: day(t.date), amount: Number(t.amount) || 0 })),
    recurrings: rows<AppData['recurrings'][number]>(j.recurrings).map((r) => ({
      ...r, label: r.label ?? '', start: day(r.start), end: isDay(r.end) ? r.end : undefined, amount: Number(r.amount) || 0, ...(r.dates ? { dates: r.dates.filter(isDay) } : {}),
    })),
    medias: rows(j.medias),
    games: rows(j.games),
    legos: rows(j.legos),
    perfumes: rows<AppData['perfumes'][number] & { photo?: string }>(j.perfumes).map(({ photo: _p, ...p }) => ({
      ...p, name: p.name ?? '', brand: p.brand ?? '', notes: { top: p.notes?.top ?? '', heart: p.notes?.heart ?? '', base: p.notes?.base ?? '' }, seasons: p.seasons ?? [], moments: p.moments ?? [], level: p.level && isDay(p.level.at) && positive(p.level.part) ? p.level : undefined,
    })),
    perfumeLog: dict(j.perfumeLog, (d, v) => isDay(d) && typeof v === 'string'),
    compliments: dict(j.compliments, (d, v) => isDay(d) && positive(v)),
    wears: rows<AppData['wears'][number]>(j.wears).map((w) => ({ ...w, name: w.name ?? '', kind: WEARS.includes(w.kind) ? w.kind : 'accessoire', addedAt: day(w.addedAt), color: typeof w.color === 'string' ? w.color : undefined, count: Number.isInteger(w.count) && w.count! > 1 ? w.count : undefined })),
    wearLog: dict(j.wearLog, (d, v) => isDay(d) && typeof v === 'string'),
    places: rows<AppData['places'][number]>(j.places).map((p) => ({ ...p, name: p.name ?? '', kind: p.kind in PLACE_KINDS ? p.kind : 'resto', status: p.status === 'fait' ? 'fait' : 'a-tester', doneAt: isDay(p.doneAt) ? p.doneAt : undefined })),
    chores: rows<AppData['chores'][number]>(j.chores).map((c) => ({ ...c, name: c.name ?? '', every: positive(c.every) ? c.every : undefined, done: (Array.isArray(c.done) ? c.done : []).filter(isDay).sort() })),
    papers: rows<AppData['papers'][number]>(j.papers).map((p) => ({ ...p, name: p.name ?? '', due: day(p.due), before: positive(p.before) ? p.before : 30 })),
    gifts: rows<AppData['gifts'][number]>(j.gifts).map((g) => ({ ...g, who: g.who ?? '', idea: g.idea ?? '', givenAt: isDay(g.givenAt) ? g.givenAt : undefined })),
    debts: rows<AppData['debts'][number]>(j.debts).map((d) => ({ ...d, who: d.who ?? '', amount: Number(d.amount) || 0, mine: !!d.mine, date: day(d.date), settledAt: isDay(d.settledAt) ? d.settledAt : undefined })),
    shopping: rows<AppData['shopping'][number]>(j.shopping).map((s) => ({ ...s, name: s.name ?? '' })),
    wishes: rows<AppData['wishes'][number]>(j.wishes).map((w) => ({ ...w, name: w.name ?? '', price: positive(w.price) ? w.price : undefined, addedAt: day(w.addedAt), askAt: day(w.askAt) })),
    trips: rows<AppData['trips'][number]>(j.trips).map((t) => ({ ...t, name: t.name ?? '', from: day(t.from), to: isDay(t.to) && t.to >= day(t.from) ? t.to : day(t.from), climate: CLIMATES.includes(t.climate) ? t.climate : 'doux', items: rows<AppData['trips'][number]['items'][number]>(t.items).map((x) => ({ ...x, name: x.name ?? '' })) })),
    dishes: rows<AppData['dishes'][number]>(j.dishes).map((x) => ({ ...x, name: x.name ?? '', items: (Array.isArray(x.items) ? x.items : []).filter((i) => typeof i === 'string') })),
    predictions: rows<AppData['predictions'][number]>(j.predictions).filter((p) => isIso(p.start) && (p.kind === 'psg' ? Array.isArray(p.score) : Array.isArray(p.podium))).map((p) => ({ ...p, title: p.title ?? '' })),
    tickets: rows<AppData['tickets'][number]>(j.tickets).map((t) => ({ ...t, name: t.name ?? '', kind: TICKETS.includes(t.kind) ? t.kind : 'autre', day: day(t.day), time: time(t.time), end: time(t.end) })),
    polls: rows<AppData['polls'][number]>(j.polls).map((p) => ({ ...p, title: p.title ?? '', createdAt: day(p.createdAt), slots: (Array.isArray(p.slots) ? p.slots : []).filter((s) => isIso(s?.start) && isIso(s?.end)) })).filter((p) => p.slots.length),
    menu: dict(j.menu, (d, v) => isDay(d) && Array.isArray(v) && v.every((x) => typeof x === 'string')),
    trophies: dict(j.trophies, (_, v) => isDay((v as { at?: unknown } | null)?.at)),
    challenge: isDay(j.challenge?.since) ? j.challenge : undefined,
    usuals: dict(j.usuals, (_, v) => positive(v)),
    city: j.city && typeof j.city.name === 'string' && Number.isFinite(j.city.lat) && Number.isFinite(j.city.lon) ? j.city : undefined,
    genshin: { ...j.genshin, checks: j.genshin?.checks ?? {} },
    limits: dict(j.limits, (_, v) => positive(v)),
    reaction: typeof j.reaction === 'number' && j.reaction > 0 ? j.reaction : undefined,
    work: normalizeWork(j.work),
  }
}
