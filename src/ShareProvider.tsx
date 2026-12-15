import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { uid, useStore } from './store'
import { useAgenda } from './useAgenda'
import { busySlots, rpc, secret, type RdvRequest } from './share'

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
  rotate: () => Promise<void>
  disable: () => Promise<void>
  accept: (r: RdvRequest) => Promise<void>
  refuse: (r: RdvRequest) => Promise<void>
  refresh: () => Promise<void>
}

const Ctx = createContext<ShareState | null>(null)

export function ShareProvider({ children }: { children: ReactNode }) {
  const { data, update } = useStore()
  const agenda = useAgenda()
  const share = data.share
  const [requests, setRequests] = useState<RdvRequest[]>([])
  const [error, setError] = useState<string>()
  const [lastSync, setLastSync] = useState<Date>()
  const eventsRef = useRef(data.events)
  eventsRef.current = data.events

  const refresh = useCallback(async () => {
    if (!share) return
    try {
      const list = await rpc<RdvRequest[]>('owner_requests', { p_share: share.id, p_owner: share.owner })
      // Rendez-vous accepté dont l'événement a été supprimé dans Paddock → annulé pour la personne
      const gone = list.filter((r) => r.status === 'accepted' && !eventsRef.current.some((e) => e.rdv === r.id))
      for (const r of gone) await rpc('set_request_status', { p_share: share.id, p_owner: share.owner, p_id: r.id, p_status: 'cancelled' })
      setRequests(list.map((r) => (gone.includes(r) ? { ...r, status: 'cancelled' as const } : r)))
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
        await rpc('publish_busy', { p_share: share.id, p_owner: share.owner, p_busy: busySlots(agenda.items, new Date()) })
        setLastSync(new Date())
        await refresh()
      } catch (e) {
        setError((e as Error).message)
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [share, agenda, refresh])

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const setStatus = async (r: RdvRequest, status: 'accepted' | 'refused') => {
    if (!share) return
    await rpc('set_request_status', { p_share: share.id, p_owner: share.owner, p_id: r.id, p_status: status })
  }

  const value: ShareState = {
    enabled: !!share,
    id: share?.id,
    requests,
    pending: requests.filter((r) => r.status === 'pending'),
    error,
    lastSync,
    enable: () => update((d) => ({ ...d, share: { id: secret(), owner: secret() } })),
    rotate: async () => {
      if (!share) return
      const id = secret()
      await rpc('rotate_share', { p_share: share.id, p_owner: share.owner, p_new: id })
      update((d) => ({ ...d, share: { ...share, id } }))
    },
    disable: async () => {
      if (!share) return
      // Le lien est déplacé vers un id jeté : l'ancien ne mène plus à rien
      await rpc('publish_busy', { p_share: share.id, p_owner: share.owner, p_busy: [] }).catch(() => {})
      await rpc('rotate_share', { p_share: share.id, p_owner: share.owner, p_new: secret() }).catch(() => {})
      update((d) => ({ ...d, share: undefined }))
      setRequests([])
    },
    accept: async (r) => {
      await setStatus(r, 'accepted')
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
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useShare() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useShare hors de ShareProvider')
  return c
}
