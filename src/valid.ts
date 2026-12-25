// Ce qui est lisible sans planter, dans des données venues d'un fichier ou du téléphone.
import { dayKey } from './dates'

/** AAAA-MM-JJ qui existe vraiment */
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayKey(new Date(`${s}T12:00`)) === s
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s))
export const isText = (s: unknown): s is string => typeof s === 'string'
export const positive = (v: unknown): v is number => typeof v === 'number' && v > 0 && Number.isFinite(v)
/** La valeur si elle convient, sinon undefined */
export const only = <T>(ok: (v: unknown) => v is T, v: unknown): T | undefined => (ok(v) ? v : undefined)
/** La valeur si elle est dans la liste, sinon `other` */
export const among = <T extends string>(all: readonly T[], v: unknown, other: T): T => (all.includes(v as T) ? (v as T) : other)
export const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
/** Lignes qui ont au moins un id */
export const rows = <T extends { id: string }>(x: unknown): T[] => list(x).filter((r): r is T => !!r && typeof r === 'object' && isText((r as T).id))
/** Dictionnaire dont on ne garde que les bonnes lignes */
export const dict = <V>(x: unknown, ok: (k: string, v: unknown) => boolean) =>
  Object.fromEntries(Object.entries(x && typeof x === 'object' ? x : {}).filter(([k, v]) => ok(k, v))) as Record<string, V>
