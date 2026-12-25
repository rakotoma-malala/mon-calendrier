import type { ReactNode } from 'react'
import Home from './pages/Home'
import Journee from './pages/Journee'
import Calendar from './pages/Calendar'
import Garage from './pages/Garage'
import Retro from './pages/Retro'
import { Icon, type IconName } from './icons'
import { Finish } from './Finish'
import { ErrorBoundary } from './ErrorBoundary'
import { useToday } from './clock'
import { useNav, type TabId } from './nav'

const TABS: { id: TabId; label: string; icon: IconName; el: ReactNode; daily?: boolean }[] = [
  { id: 'home', label: 'Accueil', icon: 'home', el: <Home />, daily: true },
  { id: 'jour', label: 'Journée', icon: 'clock', el: <Journee />, daily: true },
  { id: 'cal', label: 'Calendrier', icon: 'calendar', el: <Calendar />, daily: true },
  { id: 'sec', label: 'Garage', icon: 'garage', el: <Garage /> },
  { id: 'recap', label: 'Rétro', icon: 'mirror', el: <Retro /> },
]

export default function App() {
  const { tab, section, slide, go } = useNav()
  const day = useToday()
  const cur = TABS.find((t) => t.id === tab)!
  return (
    <>
      <Finish />
      {/* Accueil, Journée et Calendrier repartent sur aujourd'hui quand le jour change ; ailleurs, une saisie en cours est gardée */}
      <main key={cur.daily ? tab + day : tab} className={slide && `from-${slide}`}><ErrorBoundary key={tab + (section ?? '')}>{cur.el}</ErrorBoundary></main>
      <nav className="tabbar" aria-label="Onglets">
        {/* La pastille glisse d'un onglet à l'autre ; la page arrive du même côté */}
        <i className="tab-pill" style={{ transform: `translateX(${TABS.indexOf(cur) * 100}%)` }} aria-hidden="true" />
        {TABS.map((t, i) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id, undefined, t.id === tab ? undefined : i > TABS.indexOf(cur) ? 'right' : 'left')}>
            <Icon name={t.icon} size={24} />
            {t.label}
          </button>
        ))}
      </nav>
    </>
  )
}
