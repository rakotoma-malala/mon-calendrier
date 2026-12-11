import { useState } from 'react'
import Home from './pages/Home'
import Calendar from './pages/Calendar'
import Sections from './pages/Sections'
import Recap from './pages/Recap'

const TABS = [
  { id: 'home', label: 'Accueil', icon: '🏠', el: <Home /> },
  { id: 'cal', label: 'Calendrier', icon: '📅', el: <Calendar /> },
  { id: 'sec', label: 'Sections', icon: '🗂️', el: <Sections /> },
  { id: 'recap', label: 'Récap', icon: '📝', el: <Recap /> },
] as const

export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('home')
  return (
    <>
      <main>{TABS.find((t) => t.id === tab)!.el}</main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  )
}
