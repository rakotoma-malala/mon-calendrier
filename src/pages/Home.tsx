import { useState } from 'react'
import Fil from './home/Fil'
import Cartes from './home/Cartes'
import Journee from './home/Journee'
import { dayName } from './home/shared'
import { useItemEditor } from '../ItemEditor'
import { RequestsBanner } from '../RequestsBanner'

const VIEWS = [
  { id: 'fil', label: 'Fil', el: <Fil /> },
  { id: 'cartes', label: 'Cartes', el: <Cartes /> },
  { id: 'journee', label: 'Journée', el: <Journee /> },
] as const
type ViewId = (typeof VIEWS)[number]['id']
const KEY = 'mon-calendrier:vue-accueil'

export default function Home() {
  const [view, setView] = useState<ViewId>(() => {
    const v = localStorage.getItem(KEY)
    return VIEWS.some((x) => x.id === v) ? (v as ViewId) : 'fil'
  })
  const editor = useItemEditor()
  const choose = (v: ViewId) => {
    setView(v)
    localStorage.setItem(KEY, v)
  }

  return (
    <>
      <header className="home-head">
        <div>
          <p className="home-date">{dayName(new Date())}</p>
          <h1 className="home-h1">Aujourd’hui</h1>
        </div>
        <div className="seg" role="tablist" aria-label="Vue de l’accueil">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={v.id === view} className={v.id === view ? 'on' : ''} onClick={() => choose(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </header>
      <RequestsBanner />
      {VIEWS.find((v) => v.id === view)!.el}
      <div className="row">
        <button className="add-wide grow" onClick={() => editor.create('tache')}>＋ Tâche</button>
        <button className="add-wide grow" onClick={() => editor.create('perso')}>＋ Événement perso</button>
        <button className="add-wide" onClick={() => editor.create('conges')} aria-label="Poser des congés">🌴</button>
      </div>
    </>
  )
}
