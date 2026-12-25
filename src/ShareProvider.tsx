import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { uid, useStore } from './store'
import { useAgenda } from './useAgenda'
import { duelMatches } from './duel'
import { busySlots, secret, SHARE_LIMITS, type RdvRequest } from './share'
import { DEFAULT_NICK } from './fun'
import { backend, toCancel, toMove, toUnbook, type Owner } from './shareClient'

// ---------------------------------------------------------------------------
// Côté propriétaire : publie les créneaux occupés, lit les demandes, accepte / refuse.
// ---------------------------------------------------------------------------

interface ShareState {
  enabled: boolean
  id?: string
  requests: RdvRequest[]
  pending: RdvRequest[]
  error?: string
  lastSync?: Date
  enable: () => void
  nickname: string
  setNickname: (n: string) => void
  note: string
  setNote: (n: string) => void
  rotate: () => Promise<void>
  disable: () => Promise<void>
  accept: (r: RdvRequest) => Promise<void>
  refuse: (r: RdvRequest) => Promise<void>
  refresh: () => Promise<void>
  /** Le partage, créé et connu du serveur (défi pronos, sondages) */
  ensure: () => Promise<Owner>
  /** Défi pronos : dernier envoi raté */
  duelError?: string
}

const Ctx = createContext<ShareState | null>(null)

export function ShareProvider({ children }: { children: ReactNode }) {
  const { data, update, sports } = useStore()
  const agenda = useAgenda()
  const share = data.share
  const [requests, setRequests] = useState<RdvRequest[]>([])
  const [error, setError] = useState<string>()
  const [lastSync, setLastSync] = useState<Date>()
  const eventsRef = useRef(data.events)
  eventsRef.current = data.events
  /** RDV en cours d'acceptation : leur événement n'est pas encore dans l'agenda, il ne faut pas les croire supprimés */
  const accepting = useRef(new Set<string>())
  /** Dernier surnom et petit mot envoyés (inutile de les renvoyer à chaque changement d'agenda) */
  const sent = useRef<string>(undefined)
  const sentDuel = useRef<string>(undefined)
  const [duelError, setDuelError] = useState<string>()

  // Défi fermé (puis peut-être rouvert avec « Annuler ») : tout est à renvoyer
  useEffect(() => { if (!data.challenge) sentDuel.current = undefined }, [data.challenge])

  const refresh = useCallback(async () => {
    if (!share) return
    try {
      const list = await backend.requests(share)
      // RDV modifié par la personne après acceptation → repassé en attente : on le retire de l'agenda jusqu'à réacceptation
      const unbook = toUnbook(list, eventsRef.current)
      if (unbook.length) update((d) => ({ ...d, events: d.events.filter((e) => !unbook.includes(e.id)) }))
      // Rendez-vous accepté dont l'événement a été supprimé dans Paddock → annulé pour la personne
      const gone = toCancel(list.filter((r) => !accepting.current.has(r.id)), eventsRef.current)
      for (const id of gone) await backend.setStatus(share, id, 'cancelled')
      // Rendez-vous accepté déplacé dans Paddock → nouvel horaire pour la personne
      const moved = toMove(list.filter((r) => !gone.includes(r.id)), eventsRef.current)
      for (const m of moved) await backend.move(share, m.id, m.start, m.end)
      setRequests(list.map((r) => {
        if (gone.includes(r.id)) return { ...r, status: 'cancelled' as const }
        const m = moved.find((x) => x.id === r.id)
        return m ? { ...r, start_at: m.start, end_at: m.end, moved: true } : r
      }))
      setError(undefined)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [share])

  // Publication des créneaux (à l'ouverture et à chaque modification), puis lecture des demandes
  useEffect(() => {
    if (!share) return
    const t = setTimeout(async () => {
      try {
        await backend.publish(share, busySlots(agenda.items, new Date()))
        const texts = JSON.stringify([share.id, share.nickname, share.note])
        if (sent.current !== texts) {
          await backend.setNickname(share, share.nickname ?? DEFAULT_NICK)
          await backend.setNote(share, share.note ?? '')
          sent.current = texts
        }
        setLastSync(new Date())
        await refresh()
        // Défi pronos : les matchs (calendrier lu), tes pronos et les résultats, seulement s'ils ont changé
        if (data.challenge && sports.length) {
          const matches = duelMatches(sports, data.predictions, data.challenge.since, new Date()), key = share.id + JSON.stringify(matches)
          if (sentDuel.current !== key) {
            try { await backend.setDuel(share, matches); sentDuel.current = key; setDuelError(undefined) } catch (e) { setDuelError((e as Error).message) }
          }
        }
      } catch (e) {
        setError((e as Error).message)
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [share, agenda, refresh, data.challenge, data.predictions, sports])

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const setStatus = async (r: RdvRequest, status: 'accepted' | 'refused') => {
    if (!share) return
    await backend.setStatus(share, r.id, status)
  }

  const value: ShareState = {
    enabled: !!share,
    id: share?.id,
    requests,
    pending: requests.filter((r) => r.status === 'pending'),
    error,
    lastSync,
    nickname: share?.nickname ?? DEFAULT_NICK,
    setNickname: (n) => update((d) => (d.share ? { ...d, share: { ...d.share, nickname: n.slice(0, SHARE_LIMITS.nickname) } } : d)),
    note: share?.note ?? '',
    setNote: (n) => update((d) => (d.share ? { ...d, share: { ...d.share, note: n.slice(0, SHARE_LIMITS.note) } } : d)),
    enable: () => update((d) => ({ ...d, share: { id: secret(), owner: secret() } })),
    rotate: async () => {
      if (!share) return
      const id = secret()
      await backend.rotate(share, id)
      update((d) => ({ ...d, share: { ...share, id } }))
    },
    disable: async () => {
      if (!share) return
      // Le lien est déplacé vers un id jeté : l'ancien ne mène plus à rien. Si ça échoue (hors ligne…), le partage
      // reste affiché actif : sans la clé gardée ici, le lien ne pourrait plus jamais être coupé.
      await backend.publish(share, [])
      for (const p of data.polls) await backend.dropPoll(share, p.id).catch(() => {}) // leur lien à eux marcherait encore
      await backend.rotate(share, secret())
      update((d) => ({ ...d, share: undefined, challenge: undefined, polls: [] }))
      setRequests([])
    },
    accept: async (r) => {
      accepting.current.add(r.id)
      try { await setStatus(r, 'accepted') } catch (e) { accepting.current.delete(r.id); throw e }
      setTimeout(() => accepting.current.delete(r.id), 10_000)
      update((d) => ({
        ...d,
        events: [...d.events, {
          id: uid(), section: 'sorties', title: `RDV · ${r.name}${r.motif ? ` · ${r.motif}` : ''}`,
          start: new Date(r.start_at).toISOString(), end: new Date(r.end_at).toISOString(),
          ...(r.message ? { note: r.message } : {}), rdv: r.id,
        }],
      }))
      setRequests((l) => l.map((x) => (x.id === r.id ? { ...x, status: 'accepted' } : x)))
    },
    refuse: async (r) => {
      await setStatus(r, 'refused')
      setRequests((l) => l.map((x) => (x.id === r.id ? { ...x, status: 'refused' } : x)))
    },
    refresh,
    duelError,
    ensure: async () => {
      if (share && lastSync) return share
      const o = share ?? { id: secret(), owner: secret() }
      await backend.publish(o, busySlots(agenda.items, new Date()))
      if (!share) { await backend.setNickname(o, DEFAULT_NICK); update((d) => (d.share ? d : { ...d, share: o })) }
      return o
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useShare() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useShare hors de ShareProvider')
  return c
}
