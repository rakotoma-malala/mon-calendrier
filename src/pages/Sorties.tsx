import { useState } from 'react'
import { useStore } from '../store'
import { buildAgenda } from '../agenda'
import { Empty, ItemRow } from '../components'
import { availability, dayAvailability } from '../work'
import { today } from '../dates'

import { EventForm } from '../forms/EventForm'

export default function Sorties() {
  const { data } = useStore()
  const [editing, setEditing] = useState<string | null>(null)
  const edit = (id: string) => { setEditing(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const agenda = buildAgenda({ events: data.events.filter((e) => e.section === 'sorties') })
  const w = data.work
  const items = agenda.items.map((i) => {
    const a = availability(w, i.start, i.end, i.allDay)
    return a ? { ...i, detail: [i.detail, a].filter(Boolean).join(' · ') } : i
  })
  const todayLabel = dayAvailability(w, today())
  const over = (i: (typeof items)[number]) => agenda.isOver(i)

  return (
    <>
      <p className="muted">Aujourd’hui : {todayLabel}</p>
      <EventForm key={editing ?? 'new'} editing={editing} onDone={setEditing} />
      <h2 className="day">À venir</h2>
      {items.some((i) => !over(i)) ? (
        <ul className="list">{items.filter((i) => !over(i)).map((i) => <ItemRow key={i.id} item={i} onClick={() => edit(i.id)} />)}</ul>
      ) : <Empty>Rien de prévu.</Empty>}
      <h2 className="day">Déjà faites</h2>
      {items.some(over) ? (
        <ul className="list">{items.filter(over).reverse().map((i) => <ItemRow key={i.id} item={i} onClick={() => edit(i.id)} />)}</ul>
      ) : <Empty>Rien pour l'instant.</Empty>}
    </>
  )
}
