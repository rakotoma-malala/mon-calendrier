// ---------------------------------------------------------------------------
// Où on est dans l'app : onglet + section ouverte. Ouvrir une section ajoute une étape à l'historique,
// pour que le geste « retour » de l'iPhone (glisser depuis le bord) ramène à l'écran d'avant.
// ---------------------------------------------------------------------------
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { SectionId } from './types'

export type TabId = 'home' | 'jour' | 'cal' | 'sec' | 'recap'
interface Place { tab: TabId; section?: SectionId; /** Onglet à ouvrir dans la section (ou dans Rétro) */ sub?: string; pushed?: boolean }
interface Nav extends Place {
  go: (tab: TabId, sub?: string) => void
  openSection: (id: SectionId, sub?: string) => void
  back: () => void
}

const Ctx = createContext<Nav | null>(null)
const HOME: Place = { tab: 'home' }
const fromHistory = (s: unknown): Place => (s && typeof s === 'object' && 'tab' in s ? (s as Place) : HOME)

/**
 * Change d'écran. En haut avant de changer : l'écran d'arrivée peut choisir sa place (la Journée s'ouvre sur maintenant).
 * Plus bas, après : on ne peut pas descendre au-delà de l'écran qu'on quitte. La plongée vers un quartier est l'affaire du décor (`src/decor`).
 */
const move = (set: () => void, y: number) => { if (!y) window.scrollTo(0, 0); flushSync(set); if (y) window.scrollTo(0, y) }

export function NavProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState(() => fromHistory(history.state))
  const scroll = useRef(0)
  useEffect(() => {
    const onPop = (e: PopStateEvent) => { const p = fromHistory(e.state); move(() => setPlace(p), p.section ? 0 : scroll.current) }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const show = (p: Place) => {
    if (p.pushed) { scroll.current = window.scrollY; history.pushState(p, '') } else history.replaceState(p, '')
    move(() => setPlace(p), 0)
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
