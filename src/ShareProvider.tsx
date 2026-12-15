import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { uid, useStore } from './store'
import { useAgenda } from './useAgenda'
import { busySlots, secret, type RdvRequest } from './share'
import { backend, toCancel } from './shareClient'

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
      const list = await backend.requests(share)
      // Rendez-vous accepté dont l'événement a été supprimé dans Paddock → annulé pour la personne
      const gone = toCancel(list, eventsRef.current)
      for (const id of gone) await backend.setStatus(share, id, 'cancelled')
      setRequests(list.map((r) => (gone.includes(r.id) ? { ...r, status: 'cancelled' as const } : r)))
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
    await backend.setStatus(share, r.id, status)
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
      await backend.rotate(share, id)
      update((d) => ({ ...d, share: { ...share, id } }))
    },
    disable: async () => {
      if (!share) return
      // Le lien est déplacé vers un id jeté : l'ancien ne mène plus à rien
      await backend.publish(share, []).catch(() => {})
      await backend.rotate(share, secret()).catch(() => {})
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
