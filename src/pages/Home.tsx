import { useState } from 'react'
import Fil from './home/Fil'
import Cartes from './home/Cartes'
import Journee from './home/Journee'
import { dayName } from './home/shared'
import { TaskForm } from './Travail'
import { EventForm } from './Sorties'
import { today } from '../dates'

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
  const [adding, setAdding] = useState<false | 'tache' | 'perso'>(false)
  const [date, setDate] = useState(today())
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
      {VIEWS.find((v) => v.id === view)!.el}
      <div className="row">
        <button className="add-wide grow" onClick={() => (setDate(today()), setAdding('tache'))}>＋ Tâche</button>
        <button className="add-wide grow" onClick={() => setAdding('perso')}>＋ Événement perso</button>
      </div>
      {adding && (
        <div className="sheet-bg" onClick={() => setAdding(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            {adding === 'perso' ? <EventForm editing={null} onDone={() => setAdding(false)} /> : <TaskForm pickDate date={date} setDate={setDate} onDone={() => setAdding(false)} />}
          </div>
        </div>
      )}
    </>
  )
}
