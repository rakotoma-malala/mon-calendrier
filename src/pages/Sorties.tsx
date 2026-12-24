import { useState } from 'react'
import { useStore } from '../store'
import { buildAgenda } from '../agenda'
import { Empty, ItemRow } from '../components'
import { availability, dayAvailability } from '../work'
import { addDays, dayKey, keyToDate, today } from '../dates'
import { expandRepeats, findEvent } from '../repeat'

import { EventForm } from '../forms/EventForm'

export default function Sorties() {
  const { data } = useStore()
  const [editing, setEditing] = useState<string | null>(null)
  const edit = (id: string) => { setEditing(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const now = keyToDate(today())
  const agenda = buildAgenda({ events: expandRepeats(data.events.filter((e) => e.section === 'sorties'), dayKey(addDays(now, -400)), dayKey(addDays(now, 400))) })
  const w = data.work
  const items = agenda.items.map((i) => {
    const a = availability(w, i.start, i.end, i.allDay)
    return a ? { ...i, detail: [i.detail, a].filter(Boolean).join(' · ') } : i
  })
  const todayLabel = dayAvailability(w, today())
  const over = (i: (typeof items)[number]) => agenda.isOver(i)
  // Un événement qui se répète = une seule ligne : sa prochaine fois, ou la dernière s'il est fini
  const once = (list: typeof items, skip = new Set<string>()) => {
    const seen = new Set(skip)
    return list.filter((i) => { const e = findEvent(data.events, i.id)?.event; if (!e?.repeat) return true; if (seen.has(e.id)) return false; seen.add(e.id); return true })
  }
  const next = once(items.filter((i) => !over(i)))
  const past = once(items.filter(over).reverse(), new Set(next.map((i) => findEvent(data.events, i.id)!.event.id)))

  return (
    <>
      <p className="muted">Aujourd’hui : {todayLabel}</p>
      <EventForm key={editing ?? 'new'} editing={editing} onDone={setEditing} />
      <h2 className="day">À venir</h2>
      {next.length ? (
        <ul className="list">{next.map((i) => <ItemRow key={i.id} dated item={i} onClick={() => edit(i.id)} />)}</ul>
      ) : <Empty>Rien de prévu.</Empty>}
      <h2 className="day">Déjà faites</h2>
      {past.length ? (
        <ul className="list">{past.map((i) => <ItemRow key={i.id} dated item={i} onClick={() => edit(i.id)} />)}</ul>
      ) : <Empty>Rien pour l'instant.</Empty>}
    </>
  )
}
