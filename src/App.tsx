import type { ReactNode } from 'react'
import Home from './pages/Home'
import Journee from './pages/Journee'
import Calendar from './pages/Calendar'
import Garage from './pages/Garage'
import Retro from './pages/Retro'
import { Finish } from './Finish'
import { ErrorBoundary } from './ErrorBoundary'
import { useToday } from './clock'
import { useNav, type TabId } from './nav'

const TABS: { id: TabId; label: string; el: ReactNode; daily?: boolean }[] = [
  { id: 'home', label: 'Accueil', el: <Home />, daily: true },
  { id: 'jour', label: 'Journée', el: <Journee />, daily: true },
  { id: 'cal', label: 'Calendrier', el: <Calendar />, daily: true },
  { id: 'sec', label: 'Garage', el: <Garage /> },
  { id: 'recap', label: 'Rétro', el: <Retro /> },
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
        {TABS.map((t) => <button key={t.id} className={t.id === tab ? 'on' : ''} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id)}>{t.label}</button>)}
      </nav>
    </>
  )
}
