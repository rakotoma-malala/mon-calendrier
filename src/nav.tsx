// ---------------------------------------------------------------------------
// Où on est dans l'app : onglet + section ouverte. Ouvrir une section ajoute une étape à l'historique,
// pour que le geste « retour » de l'iPhone (glisser depuis le bord) ramène à l'écran d'avant.
// ---------------------------------------------------------------------------
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { SectionId } from './types'

export type TabId = 'home' | 'jour' | 'cal' | 'sec' | 'recap'
interface Place { tab: TabId; section?: SectionId; /** Onglet à ouvrir dans la section (ou dans Rétro) */ sub?: string; pushed?: boolean }
type Slide = 'left' | 'right'
interface Nav extends Place {
  /** Côté d'où arrive l'écran (changement d'onglet) */
  slide?: Slide
  go: (tab: TabId, sub?: string, slide?: Slide) => void
  openSection: (id: SectionId, sub?: string) => void
  back: () => void
}

const Ctx = createContext<Nav | null>(null)
const HOME: Place = { tab: 'home' }
const fromHistory = (s: unknown): Place => (s && typeof s === 'object' && 'tab' in s ? (s as Place) : HOME)

/**
 * Change d'écran en laissant la case du Garage devenir le haut de sa page, et l'inverse au retour (`view-transition-name: poster`,
 * index.css). Navigateur trop ancien ou « Réduire les animations » : on change d'écran, c'est tout.
 */
function morph(set: () => void, y: number, section?: SectionId) {
  // En haut avant de changer : l'écran d'arrivée peut choisir sa place (la Journée s'ouvre sur maintenant).
  // Plus bas, après : on ne peut pas descendre au-delà de l'écran qu'on quitte.
  const change = () => { if (!y) window.scrollTo(0, 0); flushSync(set); if (y) window.scrollTo(0, y) }
  if (!section || !document.startViewTransition || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) return change()
  const tile = () => document.querySelector<HTMLElement>(`[data-tile="${section}"]`)
  const mark = () => tile()?.style.setProperty('view-transition-name', 'poster')
  mark()
  const t = document.startViewTransition(() => { change(); mark() })
  t.ready.catch(() => {}) // interrompue par la suivante : rien à faire
  t.finished.catch(() => {}).then(() => tile()?.style.removeProperty('view-transition-name'))
}

export function NavProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState(() => fromHistory(history.state))
  const [slide, setSlide] = useState<Slide>()
  const now = useRef(place), scroll = useRef(0)
  const set = (p: Place, side?: Slide) => { now.current = p; setPlace(p); setSlide(side) }
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const p = fromHistory(e.state), y = p.section ? 0 : scroll.current
      // Geste « retour » de l'iPhone : Safari anime déjà la page
      morph(() => set(p), y, (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ? undefined : now.current.section)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const show = (p: Place, side?: Slide) => {
    if (p.pushed) { scroll.current = window.scrollY; history.pushState(p, '') } else history.replaceState(p, '')
    morph(() => set(p, side), 0, p.section ?? now.current.section)
  }
  return (
    <Ctx.Provider value={{
      ...place, slide,
      go: (tab, sub, side) => show({ tab, sub }, side),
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
