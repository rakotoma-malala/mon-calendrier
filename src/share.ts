import type { AgendaItem } from './agenda'
import { addDays, dayKey, keyToDate } from './dates'

// ---------------------------------------------------------------------------
// Partage : créneaux occupés envoyés à Supabase (sans aucun texte) et demandes de rendez-vous.
// ---------------------------------------------------------------------------

export const SUPABASE_URL = 'https://jdaeruftklomlxphxwbj.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_jOEkj9-Jlz8YDcLaI3-3Pg_zXkrTzwt' // clé publique, faite pour être publiée
export const SHARE_DAYS = 28

export type SlotKind = 'busy' | 'maybe' | 'pending'
export interface Slot { s: string; e: string; k: SlotKind }

export interface RdvRequest {
  id: string
  name: string
  motif: string
  message?: string
  start_at: string
  end_at: string
  status: 'pending' | 'accepted' | 'refused' | 'cancelled' | 'withdrawn'
  /** Horaire changé par le propriétaire après acceptation */
  moved?: boolean
  /** Modifiée par la personne (une demande acceptée repasse alors en attente) */
  edited?: boolean
}

/** Fonction absente du serveur : partage.sql n'a pas encore été relancé dans Supabase */
export class MissingRpc extends Error {
  constructor() { super('Pas encore activé : relance partage.sql dans Supabase (SQL Editor), puis réessaie.') }
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    signal: AbortSignal.timeout(15_000),
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  }).catch(() => { throw new Error('serveur injoignable, vérifie ta connexion') })
  const text = await r.text()
  if (!r.ok) {
    let message: string | undefined, code: string | undefined
    try { ({ message, code } = JSON.parse(text)) } catch { /* page d'erreur, pas du JSON */ }
    if (code === 'PGRST202') throw new MissingRpc()
    throw new Error(message ?? `Erreur ${r.status}`)
  }
  return (text ? JSON.parse(text) : null) as T
}

/** Identifiant aléatoire long (lien secret, clé propriétaire, jeton visiteur) */
export const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(36).padStart(2, '0')).join('')

/** Pages publiques, toutes ouvertes par un lien secret */
export type PublicPage = 'dispo' | 'defi' | 'sondage'
export const shareUrl = (id: string, page: PublicPage = 'dispo') => `${location.origin}${location.pathname.replace(/index\.html$/, '')}#/${page}/${id}`

/**
 * Créneaux à publier : ce qui est « occupé » ou « peut-être » sur les `days` prochains jours.
 * Ne lit que `dispo`, décidé là où l'élément est créé (agenda.ts, work.ts). Le type ne laisse passer que des heures :
 * un titre ou une note publié par erreur ne compile pas.
 */
export function busySlots(items: Pick<AgendaItem, 'start' | 'end' | 'allDay' | 'dispo'>[], now: Date, days = SHARE_DAYS): Slot[] {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const until = addDays(from, days + 1)
  const out: Slot[] = []
  for (const i of items) {
    const k = i.dispo
    if (!k) continue
    let s = new Date(i.start)
    let e = i.end ? new Date(i.end) : new Date(s.getTime() + 3600e3)
    if (i.allDay) {
      s = new Date(`${dayKey(s)}T00:00`)
      e = addDays(new Date(`${dayKey(e)}T00:00`), 1)
    }
    if (e <= from || s >= until) continue
    out.push({ s: (s < from ? from : s).toISOString(), e: (e > until ? until : e).toISOString(), k })
  }
  return out.sort((a, b) => a.s.localeCompare(b.s))
}

/** État d'un créneau demandé : chevauche de l'occupé, du peut-être, ou libre */
export function slotState(slots: Slot[], s: Date, e: Date): 'busy' | 'pending' | 'maybe' | 'free' {
  const hit = slots.filter((x) => new Date(x.s) < e && new Date(x.e) > s)
  return hit.some((x) => x.k === 'busy') ? 'busy' : hit.some((x) => x.k === 'pending') ? 'pending' : hit.length ? 'maybe' : 'free'
}

// --- Créneaux proposés sur la page partagée --------------------------------------------------

/** Morceaux d'un jour (0–24 h) : [début, fin, type] en minutes */
export function daySegments(slots: Slot[], key: string) {
  const d0 = keyToDate(key).getTime()
  const d1 = addDays(keyToDate(key), 1).getTime()
  return slots
    .map((x) => [Math.max(new Date(x.s).getTime(), d0), Math.min(new Date(x.e).getTime(), d1), x.k] as const)
    .filter(([a, b]) => b > a)
    .map(([a, b, k]) => ({ a: (a - d0) / 60000, b: (b - d0) / 60000, k }))
}

export const pad = (n: number) => String(n).padStart(2, '0')
export const hhmm = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`
/**
 * Blocs de 4 h (0h, 4h, 8h, 12h, 16h, 20h). Pour chacun : la plus longue plage non occupée encore à venir
 * (arrondie au quart d'heure), son état le plus prudent, et si elle couvre tout le bloc.
 */
/** 1080 → « 18h », 1110 → « 18h30 » */
export const hourLabel = (m: number) => `${pad(Math.floor(m / 60) % 24)}h${m % 60 ? pad(m % 60) : ''}`

export function openBlocks(slots: Slot[], key: string, now = new Date()) {
  const seg = daySegments(slots, key)
  const d0 = keyToDate(key).getTime()
  const nowM = Math.ceil((now.getTime() - d0) / 60000 / 15) * 15
  const rank = { pending: 2, maybe: 1 } as const
  return [0, 4, 8, 12, 16, 20].flatMap((h) => {
    const a0 = h * 60, b0 = a0 + 240
    let spans: [number, number][] = [[Math.max(a0, nowM), b0]]
    for (const x of seg.filter((x) => x.k === 'busy')) {
      spans = spans.flatMap(([a, b]) => (x.b <= a || x.a >= b ? [[a, b]] : [[a, Math.min(b, x.a)], [Math.max(a, x.b), b]]) as [number, number][])
    }
    spans = spans.map(([a, b]) => [Math.ceil(a / 15) * 15, Math.floor(b / 15) * 15] as [number, number]).filter(([a, b]) => b - a >= 30)
    if (!spans.length) return []
    const [a, b] = spans.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0]
    const worst = seg.filter((x) => x.k !== 'busy' && x.a < b && x.b > a).map((x) => x.k as 'pending' | 'maybe').sort((x, y) => rank[y] - rank[x])[0] as 'pending' | 'maybe' | undefined
    const k = worst ?? 'free'
    const full = a === a0 && b === b0
    // Fin de journée : 23:59 dans le champ heure (24:00 n'existe pas), « 24:00 » dans le libellé
    return [{ h, a, b, k, full, start: hhmm(a), end: b >= 1440 ? '23:59' : hhmm(b), label: `→ ${b >= 1440 ? '00h' : hourLabel(b)}`, title: hourLabel(a) }]
  })
}
/** Les 6 blocs du jour : ceux qu'on peut proposer, et les autres (encore à venir) marqués occupés */
export function dayBlocks(slots: Slot[], key: string, now = new Date()) {
  const open = openBlocks(slots, key, now)
  const endOf = (h: number) => keyToDate(key).getTime() + (h + 4) * 3600e3
  type Open = ReturnType<typeof openBlocks>[number]
  const busy = busySpans(slots, key)
  const out: (Open | { h: number; k: 'busy'; taken: true; title: string; label: string })[] = []
  for (const h of [0, 4, 8, 12, 16, 20]) {
    const o = open.find((x) => x.h === h)
    if (o) out.push(o)
    else if (endOf(h) > now.getTime()) {
      // Le bloc affiche toute la plage occupée qui le couvre (ex. « 09h–18h »), pas seulement ses 4 h
      const sp = busy.find(([a, b]) => a < (h + 4) * 60 && b > h * 60)
      out.push({ h, k: 'busy', taken: true, title: sp ? `${hourLabel(sp[0])}–${sp[1] >= 1440 ? '24h' : hourLabel(sp[1])}` : `${pad(h)}h`, label: 'occupé' })
    }
  }
  return out
}
/**
 * Mode VIP : les mêmes blocs, sauf que ceux qui sont pris se demandent aussi (entiers, toujours marqués occupés).
 * Ce n'est qu'une demande : la réponse reste au propriétaire.
 */
export function vipBlocks(slots: Slot[], key: string, now = new Date()) {
  const open = openBlocks(slots, key, now)
  return openBlocks(slots.filter((x) => x.k !== 'busy'), key, now).map((x) => open.find((o) => o.h === x.h) ?? { ...x, k: 'busy' as const })
}
/** Ce qui est déjà prévu, et publié « occupé », pendant une demande. Côté propriétaire seulement : garde les titres. */
export function clashes<T extends Parameters<typeof busySlots>[0][number]>(items: T[], start: string, end: string, now = new Date()): T[] {
  return items.filter((i) => i.dispo === 'busy' && slotState(busySlots([i], now), new Date(start), new Date(end)) === 'busy')
}
/** Plages occupées du jour, fusionnées quand elles se touchent (en minutes depuis minuit) */
export function busySpans(slots: Slot[], key: string) {
  const seg = daySegments(slots, key).filter((x) => x.k === 'busy').sort((x, y) => x.a - y.a)
  const out: [number, number][] = []
  for (const x of seg) {
    const last = out.at(-1)
    if (last && x.a <= last[1]) last[1] = Math.max(last[1], x.b)
    else out.push([x.a, x.b])
  }
  return out
}
/** Longue plage occupée qui commence le matin un jour de semaine : sûrement le boulot (déduit côté visiteur, rien de plus n'est publié). Finie, on n'en parle plus */
export function workLikeSpan(slots: Slot[], key: string, now = new Date()) {
  const dow = keyToDate(key).getDay()
  if (dow === 0 || dow === 6) return undefined
  const past = (now.getTime() - keyToDate(key).getTime()) / 60000
  return busySpans(slots, key).find(([a, b]) => b - a >= 6 * 60 && a >= 7 * 60 && a <= 10 * 60 && b > past)
}
/** La journée en un trait, de 8 h à minuit : ce qui n'est pas libre, en % de la largeur (`gone` : déjà passé, dessiné en dernier) */
export function dayBar(slots: Slot[], key: string, now = new Date()) {
  const at = (m: number) => Math.max(0, Math.min(100, ((m - 480) / 960) * 100))
  const past = at((now.getTime() - keyToDate(key).getTime()) / 60000)
  const spans: { k: SlotKind | 'gone'; from: number; to: number }[] = daySegments(slots, key).map((x) => ({ k: x.k, from: at(x.a), to: at(x.b) }))
  return [...spans, { k: 'gone' as const, from: 0, to: past }].filter((x) => x.to > x.from)
}
/** Deux heures par défaut, sans dépasser le créneau touché (« 16:00 », « 20:00 » → « 18:00 ») */
export function twoHours(start: string, end: string) {
  const m = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)
  return m(end) - m(start) > 120 ? hhmm(m(start) + 120) : end
}
/** Heures proposables au total (pastille du bandeau, humeur de la mascotte) */
export const blockHours = (blocks: ReturnType<typeof openBlocks>) => blocks.reduce((n, x) => n + (x.b - x.a) / 60, 0)


/** Longueurs maximales publiées (formulaire, téléphone, memoryBackend et serveur : vérifié contre partage.sql) */
export const SHARE_LIMITS = { nickname: 30, note: 100 } as const
