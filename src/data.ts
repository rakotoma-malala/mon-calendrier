// ---------------------------------------------------------------------------
// Données perso : forme vide, et remise au propre de tout ce qui entre dans l'app (stockage du
// téléphone, fichier importé). Une date ou une heure invalide ferait planter tous les écrans qui
// la lisent : elle est réparée ici, une fois pour toutes, sans jamais jeter la ligne.
// ---------------------------------------------------------------------------
import type { AppData } from './types'
import { dayKey } from './dates'
import { normalizeWork } from './work'
import { REPEATS } from './repeat'

export const emptyData = (): AppData => ({
  version: 1, events: [], tasks: [], medias: [], games: [], genshin: { checks: {} }, perfumes: [], perfumeLog: {},
  legos: [], transactions: [], recurrings: [], limits: {}, work: normalizeWork(undefined),
})

/** AAAA-MM-JJ qui existe vraiment */
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayKey(new Date(`${s}T12:00`)) === s
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s))

type Row = { id: string }
const rows = <T extends Row>(x: unknown): T[] =>
  Array.isArray(x) ? x.filter((r) => r && typeof r === 'object' && typeof r.id === 'string') : []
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
      ...(e.repeat ? { repeat: e.repeat in REPEATS ? e.repeat : undefined, repeatUntil: isDay(e.repeatUntil) ? e.repeatUntil : undefined, skip: (e.skip ?? []).filter(isDay) } : {}),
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
      ...p, name: p.name ?? '', brand: p.brand ?? '', notes: { top: p.notes?.top ?? '', heart: p.notes?.heart ?? '', base: p.notes?.base ?? '' }, seasons: p.seasons ?? [], moments: p.moments ?? [],
    })),
    perfumeLog: Object.fromEntries(Object.entries(j.perfumeLog ?? {}).filter(([d, v]) => isDay(d) && typeof v === 'string')),
    genshin: { ...j.genshin, checks: j.genshin?.checks ?? {} },
    limits: Object.fromEntries(Object.entries(j.limits ?? {}).filter(([, v]) => typeof v === 'number' && v > 0)),
    reaction: typeof j.reaction === 'number' && j.reaction > 0 ? j.reaction : undefined,
    work: normalizeWork(j.work),
  }
}
