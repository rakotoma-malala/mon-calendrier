import type { ReactNode } from 'react'
import Home from './pages/Home'
import Calendar from './pages/Calendar'
import Sections from './pages/Sections'
import Recap from './pages/Recap'
import { ErrorBoundary } from './ErrorBoundary'
import { useToday } from './clock'
import { useNav, type TabId } from './nav'

const TABS: { id: TabId; label: string; icon: string; el: ReactNode; daily?: boolean }[] = [
  { id: 'home', label: 'Accueil', icon: '🏠', el: <Home />, daily: true },
  { id: 'cal', label: 'Calendrier', icon: '📅', el: <Calendar />, daily: true },
  { id: 'sec', label: 'Sections', icon: '🗂️', el: <Sections /> },
  { id: 'recap', label: 'Récap', icon: '📝', el: <Recap /> },
]

export default function App() {
  const { tab, section, go } = useNav()
  const day = useToday()
  const cur = TABS.find((t) => t.id === tab)!
  return (
    <>
      {/* Accueil et Calendrier repartent sur aujourd'hui quand le jour change ; ailleurs, une saisie en cours est gardée */}
      <main key={cur.daily ? tab + day : tab}><ErrorBoundary key={tab + (section ?? '')}>{cur.el}</ErrorBoundary></main>
      <nav className="tabbar" aria-label="Onglets">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id)}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  )
}
