// ---------------------------------------------------------------------------
// Où on est dans l'app : onglet + section ouverte. Ouvrir une section ajoute une étape à l'historique,
// pour que le geste « retour » de l'iPhone (glisser depuis le bord) ramène à l'écran d'avant.
// ---------------------------------------------------------------------------
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { SectionId } from './types'

export type TabId = 'home' | 'jour' | 'cal' | 'sec' | 'recap'
interface Place { tab: TabId; section?: SectionId; /** Onglet à ouvrir dans la section (ou dans Récap) */ sub?: string; pushed?: boolean }
interface Nav extends Place {
  go: (tab: TabId, sub?: string) => void
  openSection: (id: SectionId, sub?: string) => void
  back: () => void
}

const Ctx = createContext<Nav | null>(null)
const HOME: Place = { tab: 'home' }
const fromHistory = (s: unknown): Place => (s && typeof s === 'object' && 'tab' in s ? (s as Place) : HOME)

export function NavProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState(() => fromHistory(history.state))
  useEffect(() => {
    const onPop = (e: PopStateEvent) => setPlace(fromHistory(e.state))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const show = (p: Place) => {
    if (p.pushed) history.pushState(p, '')
    else history.replaceState(p, '')
    window.scrollTo(0, 0)
    setPlace(p)
  }
  return (
    <Ctx.Provider value={{
      ...place,
      go: (tab, sub) => show({ tab, sub }),
      openSection: (section, sub) => show({ tab: 'sec', section, sub, pushed: true }),
      back: () => (place.pushed ? history.back() : show({ tab: 'sec' })),
    }}>{children}</Ctx.Provider>
  )
}

export function useNav() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useNav hors de NavProvider')
  return c
}
