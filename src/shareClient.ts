import { rpc, SHARE_LIMITS, type RdvRequest, type Slot } from './share'
import type { DuelMatch, DuelView, Score } from './duel'
import { POLL_LIMITS, type PollView } from './poll'
import type { Poll, PollSlot } from './types'

// ---------------------------------------------------------------------------
// Client de partage : seul endroit qui parle au serveur. Deux adapters :
// Supabase (l'app) et mémoire (tests), qui suivent les mêmes règles que supabase/partage.sql.
// ---------------------------------------------------------------------------

export interface Owner { id: string; owner: string }
export interface SlotRequest { name: string; motif: string; message: string; start: string; end: string }
export type VisitorRequest = Pick<RdvRequest, 'id' | 'name' | 'motif' | 'message' | 'start_at' | 'end_at' | 'status' | 'moved'>

export interface ShareBackend {
  // Propriétaire
  publish(o: Owner, busy: Slot[]): Promise<void>
  requests(o: Owner): Promise<RdvRequest[]>
  setStatus(o: Owner, id: string, status: 'accepted' | 'refused' | 'cancelled'): Promise<void>
  move(o: Owner, id: string, start: string, end: string): Promise<void>
  rotate(o: Owner, newId: string): Promise<void>
  setNickname(o: Owner, nick: string): Promise<void>
  setNote(o: Owner, note: string): Promise<void>
  /** Matchs du défi pronos ; [] = défi fermé */
  setDuel(o: Owner, matches: DuelMatch[]): Promise<void>
  openPoll(o: Owner, p: Pick<Poll, 'id' | 'title' | 'slots'>): Promise<void>
  /** Date retenue ; undefined = rouvrir le vote */
  closePoll(o: Owner, id: string, chosen?: number): Promise<void>
  dropPoll(o: Owner, id: string): Promise<void>
  // Visiteur
  get(shareId: string): Promise<{ slots: Slot[]; updatedAt: string; nickname?: string; note?: string; /** Défi pronos ouvert */ duel?: boolean } | null>
  request(shareId: string, visitor: string, r: SlotRequest): Promise<string>
  mine(shareId: string, visitor: string): Promise<VisitorRequest[]>
  withdraw(shareId: string, visitor: string, id: string): Promise<void>
  /** Modifier sa demande (en attente ou acceptée → repasse en attente) */
  edit(shareId: string, visitor: string, id: string, r: Omit<SlotRequest, 'name'>): Promise<void>
  /** null = pas de défi ouvert. L'app lit la même chose, sans jeton : elle ne voit donc pas les pronos des potes avant le match */
  duel(shareId: string, visitor: string): Promise<DuelView | null>
  /** Un prono par match, définitif, avant le coup d'envoi */
  playDuel(shareId: string, visitor: string, name: string, match: string, score: Score): Promise<void>
  poll(id: string, visitor: string): Promise<PollView | null>
  votePoll(id: string, visitor: string, name: string, slots: number[]): Promise<void>
}

export const supabaseBackend: ShareBackend = {
  publish: (o, busy) => rpc('publish_busy', { p_share: o.id, p_owner: o.owner, p_busy: busy }),
  requests: (o) => rpc('owner_requests', { p_share: o.id, p_owner: o.owner }),
  setStatus: (o, id, status) => rpc('set_request_status', { p_share: o.id, p_owner: o.owner, p_id: id, p_status: status }),
  move: (o, id, start, end) => rpc('move_request', { p_share: o.id, p_owner: o.owner, p_id: id, p_start: start, p_end: end }),
  setNote: (o, note) => rpc('set_note', { p_share: o.id, p_owner: o.owner, p_note: note }),
  setNickname: (o, nick) => rpc('set_nickname', { p_share: o.id, p_owner: o.owner, p_nick: nick }),
  rotate: (o, newId) => rpc('rotate_share', { p_share: o.id, p_owner: o.owner, p_new: newId }),
  get: async (shareId) => {
    const [s] = await rpc<{ busy: Slot[]; pending?: Slot[]; updated_at: string; nickname?: string | null; note?: string | null; duel?: boolean }[]>('get_share', { p_share: shareId })
    return s ? { slots: [...s.busy, ...(s.pending ?? [])], updatedAt: s.updated_at, nickname: s.nickname ?? undefined, note: s.note ?? undefined, duel: s.duel } : null
  },
  request: (shareId, visitor, r) => rpc('request_slot', { p_share: shareId, p_name: r.name, p_motif: r.motif, p_message: r.message, p_start: r.start, p_end: r.end, p_visitor: visitor }),
  mine: (shareId, visitor) => rpc('visitor_requests', { p_share: shareId, p_visitor: visitor }),
  withdraw: (shareId, visitor, id) => rpc('withdraw_request', { p_share: shareId, p_id: id, p_visitor: visitor }),
  edit: (shareId, visitor, id, r) => rpc('edit_request', { p_share: shareId, p_id: id, p_visitor: visitor, p_motif: r.motif, p_message: r.message, p_start: r.start, p_end: r.end }),
  setDuel: (o, matches) => rpc('set_duel', { p_share: o.id, p_owner: o.owner, p_matches: matches }),
  duel: (shareId, visitor) => rpc('get_duel', { p_share: shareId, p_visitor: visitor }),
  playDuel: (shareId, visitor, name, match, [a, b]) => rpc('play_duel', { p_share: shareId, p_visitor: visitor, p_name: name, p_match: match, p_a: a, p_b: b }),
  openPoll: (o, p) => rpc('open_poll', { p_share: o.id, p_owner: o.owner, p_id: p.id, p_title: p.title, p_slots: p.slots }),
  closePoll: (o, id, chosen) => rpc('close_poll', { p_share: o.id, p_owner: o.owner, p_id: id, p_chosen: chosen ?? null }),
  dropPoll: (o, id) => rpc('drop_poll', { p_share: o.id, p_owner: o.owner, p_id: id }),
  poll: async (id, visitor) => { const p = await rpc<(Omit<PollView, 'chosen'> & { chosen: number | null }) | null>('get_poll', { p_id: id, p_visitor: visitor }); return p && { ...p, nick: p.nick ?? undefined, chosen: p.chosen ?? undefined } },
  votePoll: (id, visitor, name, slots) => rpc('vote_poll', { p_id: id, p_visitor: visitor, p_name: name, p_slots: slots }),
}

/** Serveur en mémoire, mêmes règles que partage.sql (pour les tests) */
export function memoryBackend(now = () => new Date()): ShareBackend {
  const shares = new Map<string, { owner: string; busy: Slot[]; updatedAt: string; nickname?: string; note?: string; duel?: DuelMatch[] }>()
  const picks: { share: string; m: string; who: string; n: string; a: number; b: number }[] = []
  const polls = new Map<string, { share: string; title: string; slots: PollSlot[]; chosen?: number; votes: { who: string; n: string; s: number[] }[] }>()
  const reqs: (RdvRequest & { share: string; visitor: string })[] = []
  let n = 0
  const person = (visitor: string, name: string) => {
    if (visitor.length < 16) throw new Error('jeton invalide')
    const s = name.trim()
    if (!s || s.length > POLL_LIMITS.name) throw new Error('prénom invalide')
    return s
  }
  const owned = (o: Owner) => {
    const s = shares.get(o.id)
    if (!s || s.owner !== o.owner) throw new Error('non autorisé')
    return s
  }
  return {
    async publish(o, busy) {
      if (o.id.length < 16 || o.owner.length < 16) throw new Error('identifiants trop courts')
      const s = shares.get(o.id)
      if (s && s.owner !== o.owner) throw new Error('non autorisé')
      shares.set(o.id, { ...s, owner: o.owner, busy, updatedAt: now().toISOString() })
    },
    async requests(o) {
      owned(o)
      return reqs.filter((r) => r.share === o.id).map(({ share: _s, visitor: _v, ...r }) => r)
    },
    async setStatus(o, id, status) {
      owned(o)
      const r = reqs.find((x) => x.id === id && x.share === o.id)
      if (r) r.status = status
    },
    async move(o, id, start, end) {
      owned(o)
      if (new Date(end) <= new Date(start)) throw new Error('horaires invalides')
      const r = reqs.find((x) => x.id === id && x.share === o.id && x.status === 'accepted')
      if (r) Object.assign(r, { start_at: new Date(start).toISOString(), end_at: new Date(end).toISOString(), moved: true })
    },
    async setNote(o, note) {
      owned(o).note = note.trim().slice(0, SHARE_LIMITS.note) || undefined
    },
    async setNickname(o, nick) {
      owned(o).nickname = nick.trim().slice(0, SHARE_LIMITS.nickname) || undefined
    },
    async rotate(o, newId) {
      const s = owned(o)
      if (newId.length < 16) throw new Error('non autorisé')
      shares.delete(o.id)
      shares.set(newId, s)
      for (const r of [...reqs, ...picks, ...polls.values()]) if (r.share === o.id) r.share = newId
    },
    async get(shareId) {
      const s = shares.get(shareId)
      if (!s) return null
      const pending = reqs.filter((r) => r.share === shareId && r.status === 'pending' && new Date(r.end_at) > now())
        .map((r) => ({ s: r.start_at, e: r.end_at, k: 'pending' as const }))
      return { slots: [...s.busy, ...pending], updatedAt: s.updatedAt, nickname: s.nickname, note: s.note, duel: !!s.duel?.length }
    },
    async request(shareId, visitor, r) {
      if (!shares.has(shareId)) throw new Error('lien inconnu')
      const s = new Date(r.start), e = new Date(r.end), t = now().getTime()
      if (s.getTime() < t - 3600e3 || s.getTime() > t + 29 * 86400e3) throw new Error('hors des 4 prochaines semaines')
      if (e <= s || e.getTime() > s.getTime() + 86400e3) throw new Error('horaires invalides')
      const pending = reqs.filter((x) => x.share === shareId && x.status === 'pending')
      const same = pending.filter((x) => x.name.trim().toLowerCase() === r.name.trim().toLowerCase())
      if (pending.length >= 10 || same.length >= 3) throw new Error('trop de demandes en attente')
      const id = `r${++n}`
      reqs.push({ id, share: shareId, visitor, name: r.name.trim(), motif: r.motif, message: r.message, start_at: s.toISOString(), end_at: e.toISOString(), status: 'pending' })
      return id
    },
    async mine(shareId, visitor) {
      return reqs.filter((r) => r.share === shareId && r.visitor === visitor)
        .map(({ id, name, motif, message, start_at, end_at, status, moved }) => ({ id, name, motif, message, start_at, end_at, status, moved: !!moved }))
    },
    async withdraw(shareId, visitor, id) {
      const r = reqs.find((x) => x.id === id && x.share === shareId && x.visitor === visitor && x.status === 'pending')
      if (r) r.status = 'withdrawn'
    },
    async edit(shareId, visitor, id, r) {
      const s = new Date(r.start), e = new Date(r.end), t = now().getTime()
      if (s.getTime() < t - 3600e3 || s.getTime() > t + 29 * 86400e3) throw new Error('hors des 4 prochaines semaines')
      if (e <= s || e.getTime() > s.getTime() + 86400e3) throw new Error('horaires invalides')
      const x = reqs.find((q) => q.id === id && q.share === shareId && q.visitor === visitor && (q.status === 'pending' || q.status === 'accepted'))
      if (!x) throw new Error('demande non modifiable')
      Object.assign(x, { motif: r.motif.trim(), message: r.message.trim(), start_at: s.toISOString(), end_at: e.toISOString(), status: 'pending', edited: true, moved: false })
    },
    async setDuel(o, matches) { owned(o).duel = matches },
    async duel(shareId, visitor) {
      const s = shares.get(shareId)
      if (!s?.duel?.length) return null
      const here = picks.filter((p) => p.share === shareId), begun = (m: DuelMatch) => new Date(m.start) <= now()
      return {
        nick: s.nickname,
        matches: s.duel.map((m) => ({ ...m, ready: !!m.pick, count: here.filter((p) => p.m === m.id).length, pick: begun(m) || here.some((p) => p.m === m.id && p.who === visitor) ? m.pick : null })),
        picks: here.filter((p) => { const m = s.duel!.find((x) => x.id === p.m); return m && (p.who === visitor || begun(m)) }).map((p) => ({ p: `p-${p.who.slice(0, 5)}`, n: p.n, m: p.m, a: p.a, b: p.b, me: p.who === visitor })),
      }
    },
    async playDuel(shareId, visitor, name, match, [a, b]) {
      const n = person(visitor, name), m = shares.get(shareId)?.duel?.find((x) => x.id === match)
      if (![a, b].every((x) => Number.isInteger(x) && x >= 0 && x <= 20)) throw new Error('score invalide')
      if (!m) throw new Error('match inconnu')
      if (new Date(m.start) <= now()) throw new Error('trop tard, le match a commencé')
      if (picks.some((p) => p.share === shareId && p.m === match && p.who === visitor)) throw new Error('déjà joué')
      picks.push({ share: shareId, m: match, who: visitor, n, a, b })
      for (const p of picks) if (p.share === shareId && p.who === visitor) p.n = n
    },
    async openPoll(o, p) {
      owned(o)
      if (p.slots.length < POLL_LIMITS.min || p.slots.length > POLL_LIMITS.max) throw new Error('entre 2 et 5 dates')
      polls.set(p.id, { share: o.id, title: p.title.trim().slice(0, POLL_LIMITS.title), slots: p.slots, votes: [] })
    },
    async closePoll(o, id, chosen) {
      owned(o)
      const p = polls.get(id)
      if (!p || p.share !== o.id || (chosen !== undefined && !p.slots[chosen])) throw new Error('sondage inconnu')
      p.chosen = chosen
    },
    async dropPoll(o, id) { owned(o); if (polls.get(id)?.share === o.id) polls.delete(id) },
    async poll(id, visitor) {
      const p = polls.get(id)
      return p ? { nick: shares.get(p.share)?.nickname, title: p.title, slots: p.slots, chosen: p.chosen, votes: p.votes.map((v) => ({ n: v.n, s: v.s, me: v.who === visitor })) } : null
    },
    async votePoll(id, visitor, name, slots) {
      const n = person(visitor, name), p = polls.get(id)
      if (!p) throw new Error('sondage inconnu')
      if (p.chosen !== undefined) throw new Error('la date est déjà choisie')
      if (slots.some((i) => !p.slots[i])) throw new Error('date inconnue')
      const s = [...new Set(slots)].sort(), old = p.votes.find((v) => v.who === visitor)
      if (old) Object.assign(old, { n, s })
      else p.votes.push({ who: visitor, n, s })
    },
  }
}

/** Événements Paddock d'un RDV que la personne a modifié (repassé en attente) → à retirer de l'agenda */
export function toUnbook(requests: Pick<RdvRequest, 'id' | 'status'>[], events: { id: string; rdv?: string }[]): string[] {
  const pending = new Set(requests.filter((r) => r.status === 'pending').map((r) => r.id))
  return events.filter((e) => e.rdv && pending.has(e.rdv)).map((e) => e.id)
}

/** RDV acceptés dont l'événement n'existe plus dans Paddock → à annuler chez la personne */
export function toCancel(requests: Pick<RdvRequest, 'id' | 'status'>[], events: { rdv?: string }[]): string[] {
  const kept = new Set(events.map((e) => e.rdv).filter(Boolean))
  return requests.filter((r) => r.status === 'accepted' && !kept.has(r.id)).map((r) => r.id)
}

/** RDV acceptés dont l'événement a changé d'horaire dans Paddock → nouvel horaire à envoyer */
export function toMove(requests: Pick<RdvRequest, 'id' | 'status' | 'start_at' | 'end_at'>[], events: { rdv?: string; start: string; end?: string }[]) {
  const t = (s: string) => new Date(s).getTime()
  return requests.flatMap((r) => {
    const e = r.status === 'accepted' ? events.find((x) => x.rdv === r.id) : undefined
    if (!e?.end || (t(e.start) === t(r.start_at) && t(e.end) === t(r.end_at))) return []
    return [{ id: r.id, start: new Date(e.start).toISOString(), end: new Date(e.end).toISOString() }]
  })
}

/** Backend utilisé par l'app (remplaçable dans les tests) */
export let backend: ShareBackend = supabaseBackend
export const setBackend = (b: ShareBackend) => { backend = b }
