import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from './store'
import { useAgenda } from './useAgenda'
import { useReturn } from './clock'
import { busySlots, secret, SHARE_LIMITS, type RdvRequest } from './share'
import { DEFAULT_NICK } from './fun'
import { backend, type Owner } from './shareClient'
import { shareSync, type ShareView } from './shareSync'

// Côté propriétaire : relie la synchro (`shareSync`, qui porte toutes les règles) aux données et à l'écran.

interface ShareState extends ShareView {
  enabled: boolean
  id?: string
  pending: RdvRequest[]
  enable: () => void
  nickname: string
  setNickname: (n: string) => void
  note: string
  setNote: (n: string) => void
  rotate: () => Promise<void>
  disable: () => Promise<void>
  accept: (r: RdvRequest) => Promise<void>
  refuse: (r: RdvRequest) => Promise<void>
  /** Le partage, créé et connu du serveur (sondages) */
  ensure: () => Promise<Owner>
  /** Défi pronos ; false = aucun match à pronostiquer */
  openDuel: (since: string) => Promise<boolean>
  closeDuel: () => Promise<void>
}

const Ctx = createContext<ShareState | null>(null)

export function ShareProvider({ children }: { children: ReactNode }) {
  const { data, update, rawSports: sports } = useStore()
  const agenda = useAgenda()
  const { share } = data
  const [view, setView] = useState<ShareView>({ requests: [] })
  const now = useRef({ data, sports, agenda })
  now.current = { data, sports, agenda }
  const [sync] = useState(() => shareSync(backend, {
    read: () => ({ data: now.current.data, sports: now.current.sports, busy: () => busySlots(now.current.agenda.items, new Date()) }),
    update,
    show: (p) => setView((v) => ({ ...v, ...p })),
  }))

  // À l'ouverture et à chaque modification
  useEffect(() => {
    if (!share) return
    const t = setTimeout(() => void sync.publish(), 1500)
    return () => clearTimeout(t)
  }, [sync, share, agenda, data.challenge, data.predictions, sports])
  useReturn(() => void sync.refresh())

  const value: ShareState = {
    ...view, ...sync,
    enabled: !!share,
    id: share?.id,
    pending: view.requests.filter((r) => r.status === 'pending'),
    nickname: share?.nickname ?? DEFAULT_NICK,
    setNickname: (n) => update((d) => (d.share ? { ...d, share: { ...d.share, nickname: n.slice(0, SHARE_LIMITS.nickname) } } : d)),
    note: share?.note ?? '',
    setNote: (n) => update((d) => (d.share ? { ...d, share: { ...d.share, note: n.slice(0, SHARE_LIMITS.note) } } : d)),
    enable: () => update((d) => ({ ...d, share: { id: secret(), owner: secret() } })),
    accept: (r) => sync.answer(r.id, 'accepted'),
    refuse: (r) => sync.answer(r.id, 'refused'),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useShare() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useShare hors de ShareProvider')
  return c
}
