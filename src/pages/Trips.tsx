// Valises : la liste des départs, et celle à cocher quand on en ouvre une.
import { useState } from 'react'
import { useCollection } from '../collections'
import { uid } from '../store'
import { Empty, Line } from '../components'
import { Icon } from '../icons'
import { Sheet } from '../Sheet'
import { useToday } from '../clock'
import { keyToDate, until } from '../dates'
import { tripDays } from '../trips'
import { TripForm } from '../forms/TripForm'
import type { Trip } from '../types'

const short = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const dates = (t: Trip) => (t.from === t.to ? short(t.from) : `${short(t.from)} au ${short(t.to)}`)

export function Trips() {
  const { items, patch } = useCollection('trips')
  const day = useToday()
  const next = items.filter((t) => t.to >= day).sort((a, b) => a.from.localeCompare(b.from)), past = items.filter((t) => t.to < day).sort((a, b) => b.from.localeCompare(a.from))
  const [id, setId] = useState(next.length === 1 ? next[0].id : '')
  const [form, setForm] = useState<{ editing?: Trip; again?: Trip } | null>(null)
  const [text, setText] = useState('')
  const t = items.find((x) => x.id === id)
  const sheet = form && <Sheet onClose={() => setForm(null)}><TripForm {...form} onDone={(x) => { setForm(null); if (x) setId(x) }} /></Sheet>

  if (t) {
    const left = t.items.filter((x) => !x.done), done = t.items.filter((x) => x.done)
    const add = () => {
      const names = text.split(/[,;]+/).map((x) => x.trim()).filter((n) => n && !t.items.some((x) => x.name.toLowerCase() === n.toLowerCase()))
      if (names.length) patch(t.id, { items: [...t.items, ...names.map((n) => ({ id: uid(), name: n.charAt(0).toUpperCase() + n.slice(1) }))] })
      setText('')
    }
    const mark = (x: string) => patch(t.id, { items: t.items.map((y) => (y.id === x ? { ...y, done: !y.done } : y)) })
    return (
      <>
        <button type="button" className="link" onClick={() => setId('')}>‹ Toutes les valises</button>
        <section className="card trip">
          <strong>{t.name}</strong>
          <span className="muted">{dates(t)}, {tripDays(t)} jour{tripDays(t) > 1 ? 's' : ''}{t.from >= day ? ` · départ ${until(t.from, day)}` : ''}</span>
          <span className="bar"><i style={{ width: `${t.items.length ? (done.length / t.items.length) * 100 : 0}%` }} /></span>
          <span className="muted">{left.length ? `${done.length} sur ${t.items.length} dans la valise` : '✅ Valise bouclée'}</span>
          <div className="row"><button type="button" className="grow" onClick={() => setForm({ editing: t })}>Dates et météo</button><button type="button" className="grow" onClick={() => setForm({ again: t })}>Refaire</button></div>
        </section>
        <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Ajouter à la valise" placeholder="Ajouter (ex. Switch, livre)" enterKeyHint="done" />
          <button disabled={!text.trim()}>Ajouter</button>
        </form>
        <ul className="tasks shop">
          {[...left, ...done].map((x) => (
            <li key={x.id} className={x.done ? 'got' : ''}>
              <button type="button" className="line" aria-pressed={!!x.done} onClick={() => mark(x.id)}>
                <span className={`box${x.done ? ' on' : ''}`} aria-hidden="true">{x.done && <Icon name="check" size={16} />}</span>{x.name}
              </button>
              <button type="button" className="line-x" aria-label={`Enlever ${x.name}`} onClick={() => patch(t.id, { items: t.items.filter((y) => y.id !== x.id) }, `${x.name} : enlevé`)}><Icon name="close" size={18} /></button>
            </li>
          ))}
        </ul>
        {sheet}
      </>
    )
  }
  const line = (x: Trip) => {
    const n = x.items.filter((y) => y.done).length
    return <Line key={x.id} title={x.name} detail={`${dates(x)} · ${n} sur ${x.items.length}`} onOpen={() => setId(x.id)}><button type="button" className="do" onClick={() => setForm({ again: x })}>Refaire</button></Line>
  }
  return (
    <>
      <button className="add-wide" onClick={() => setForm({})}>+ Préparer une valise</button>
      {next.length > 0 && <ul className="tasks">{next.map(line)}</ul>}
      {!items.length && <Empty>Dis où tu vas et combien de jours : la liste se remplit toute seule, et tu la réutilises la fois d’après.</Empty>}
      {past.length > 0 && <><h2 className="day">Déjà partis</h2><ul className="tasks">{past.map(line)}</ul></>}
      {sheet}
    </>
  )
}
