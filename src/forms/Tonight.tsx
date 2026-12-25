// « Je fais quoi ce soir ? » : une idée tirée de tes listes, qui tient dans le temps libre de la soirée.
import { useState } from 'react'
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { useNav } from '../nav'
import { useItemEditor } from '../ItemEditor'
import { today } from '../dates'
import { time } from '../pages/home/shared'
import { dishesOn } from '../menu'
import { drawIdea, eveningIdeas, freeTonight, type Idea } from '../tonight'

const long = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`)

export function Tonight({ onDone }: { onDone: () => void }) {
  const { data } = useStore()
  const agenda = useAgenda()
  const { openSection } = useNav()
  const { create } = useItemEditor()
  // Tiré une fois à l'ouverture : la minute qui passe ne change pas l'idée affichée
  const [{ evening, ideas }] = useState(() => {
    const day = agenda.day(today()), e = freeTonight(today(), day, new Date())
    return { evening: e, ideas: eveningIdeas(data, day.events, e) }
  })
  const [seen, setSeen] = useState<string[]>(() => { const i = drawIdea(ideas, []); return i ? [i.id] : [] })
  const menu = dishesOn(data.menu, data.dishes, today())
  const cur = ideas.find((i) => i.id === seen.at(-1))
  const take = (i: Idea) => {
    if (i.family === 'lieu') return create('perso', today(), { title: `${i.icon} ${i.title}`, time: time(evening.from) })
    onDone()
    openSection(i.section)
  }
  return (
    <>
      <h2>🎲 Je fais quoi ce soir ?</h2>
      <p className="muted">{evening.minutes >= 20 ? `Tu as ${long(evening.minutes)} devant toi, à partir de ${time(evening.from)}.` : 'Ta soirée est déjà pleine. Profite.'}</p>
      {menu.length > 0 && <p className="tonight-menu">🍝 Au menu : <b>{menu.map((x) => x.name).join(', ')}</b></p>}
      {cur ? (
        <section className="tonight" key={seen.length}>
          <span aria-hidden="true">{cur.icon}</span>
          <strong>{cur.title}</strong>
          <small>{cur.why}</small>
        </section>
      ) : evening.minutes >= 20 && <p className="empty">Rien ne tient dans ce temps-là. Ajoute des séries, des films, des jeux ou des restos à tester, et je piocherai dedans.</p>}
      {cur && (
        <div className="row">
          <button type="button" className="primary grow" onClick={() => take(cur)}>{cur.family === 'lieu' ? 'On y va' : 'Ça me va'}</button>
          {ideas.length > 1 && <button type="button" className="grow" onClick={() => setSeen([...seen, drawIdea(ideas, seen)!.id])}>🎲 Autre chose</button>}
        </div>
      )}
    </>
  )
}
