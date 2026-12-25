import type { ReactNode } from 'react'
import Home from './pages/Home'
import Journee from './pages/Journee'
import Calendar from './pages/Calendar'
import Sections from './pages/Sections'
import Recap from './pages/Recap'
import { Icon, type IconName } from './icons'
import { Finish } from './Finish'
import { ErrorBoundary } from './ErrorBoundary'
import { useToday } from './clock'
import { useNav, type TabId } from './nav'

const TABS: { id: TabId; label: string; icon: IconName; el: ReactNode; daily?: boolean }[] = [
  { id: 'home', label: 'Accueil', icon: 'home', el: <Home />, daily: true },
  { id: 'jour', label: 'Journée', icon: 'clock', el: <Journee />, daily: true },
  { id: 'cal', label: 'Calendrier', icon: 'calendar', el: <Calendar />, daily: true },
  { id: 'sec', label: 'Sections', icon: 'grid', el: <Sections /> },
  { id: 'recap', label: 'Récap', icon: 'flag', el: <Recap /> },
]

export default function App() {
  const { tab, section, go } = useNav()
  const day = useToday()
  const cur = TABS.find((t) => t.id === tab)!
  return (
    <>
      <Finish />
      {/* Accueil, Journée et Calendrier repartent sur aujourd'hui quand le jour change ; ailleurs, une saisie en cours est gardée */}
      <main key={cur.daily ? tab + day : tab}><ErrorBoundary key={tab + (section ?? '')}>{cur.el}</ErrorBoundary></main>
      <nav className="tabbar" aria-label="Onglets">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} size={24} />
            {t.label}
          </button>
        ))}
      </nav>
    </>
  )
}
