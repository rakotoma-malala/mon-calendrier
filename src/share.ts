import type { AgendaItem } from './agenda'
import { addDays, dayKey } from './dates'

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
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const text = await r.text()
  if (!r.ok) throw new Error(JSON.parse(text || '{}').message ?? `Erreur ${r.status}`)
  return (text ? JSON.parse(text) : null) as T
}

/** Identifiant aléatoire long (lien secret, clé propriétaire, jeton visiteur) */
export const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(36).padStart(2, '0')).join('')

export const shareUrl = (id: string) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}#/dispo/${id}`

/**
 * Créneaux à publier : ce qui est « occupé » ou « peut-être » sur les `days` prochains jours.
 * Occupé : journée au bureau, réunions, événements perso. Peut-être : télétravail.
 * Ignorés : tâches, congés, RTT, fériés, sports, budget. Aucun titre n'est gardé.
 */
export function busySlots(items: AgendaItem[], now: Date, days = SHARE_DAYS): Slot[] {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const until = addDays(from, days + 1)
  const out: Slot[] = []
  for (const i of items) {
    let k: SlotKind | null = null
    if (i.section === 'sorties') k = 'busy'
    else if (i.section === 'travail' && i.id.startsWith('meet-')) k = 'busy'
    else if (i.section === 'travail' && i.presence && !i.allDay) k = i.title.includes('Télétravail') ? 'maybe' : 'busy'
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
