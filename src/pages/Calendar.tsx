import { QuickAdd } from '../QuickAdd'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { useNav } from '../nav'
import { signOfDay, specialDays, tripOn, type Sign } from '../monthMarks'
import { useDecor, useScene, useThumbnail } from '../decor/Decor'
import { tripDays } from '../trips'
import { useAgenda } from '../useAgenda'
import { sectionById } from '../sections'
import { dayKey, dayLabel, keyToDate, monthLabel, mondayOf, addDays, today } from '../dates'
import { Icon } from '../icons'
import { Empty, ItemRow, Tabs } from '../components'
import type { Section } from '../types'
import { useItemEditor } from '../ItemEditor'
import { RequestsBanner } from '../RequestsBanner'
import { useTasks } from '../tasks'
import { SportsDown } from '../SportsDown'

/** L'objet du jour ; l'emoji tant qu'il n'est pas dessiné n'aiderait pas : la place reste vide, sauf sans 3D */
function Mark({ sign }: { sign: Sign }) {
  const { on } = useDecor(), src = useThumbnail(on ? sign.object : undefined)
  return <span className="mark" aria-hidden="true">{on ? src && <img src={src} alt="" /> : <i>{sign.emoji}</i>}{sign.more > 0 && <small>+{sign.more}</small>}</span>
}

/** Ce que montrent les objets et la liste du jour */
const FILTERS: [string, string, (s: Section) => boolean][] = [
  ['moi', 'Perso + Travail', (s) => s.id === 'sorties' || s.id === 'travail'],
  ['sport', 'Sport', (s) => s.group === 'sport'],
  ['budget', 'Budget', (s) => s.id === 'budget'],
  ['tout', 'Tout', () => true],
]

export default function Calendar() {
  useScene({ kind: 'ciel' })
  const agenda = useAgenda()
  const { data: { trips }, sports } = useStore(), { openSection } = useNav()
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(today())
  const editor = useItemEditor()
  const tasks = useTasks()
  const [filter, setFilter] = useState('moi')

  const keep = FILTERS.find(([k]) => k === filter)![2]
  const on = (k: string) => agenda.day(k).all.filter((i) => keep(sectionById(i.section)))
  const start = mondayOf(month)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const from = dayKey(start)
  const special = useMemo(() => specialDays(Array.from({ length: 42 }, (_, i) => dayKey(addDays(keyToDate(from), i))), sports), [from, sports])
  /** Choisir un jour (d'un mois voisin : on y va) */
  const choose = (k: string) => {
    const d = keyToDate(k)
    setSelected(k)
    if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
  }
  const away = selected !== today() || dayKey(month).slice(0, 7) !== today().slice(0, 7)
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  const shown = on(selected), trip2 = tripOn(selected, trips)

  return (
    <div className="haut">
      <header className="top">
        <h1>{monthLabel(month)}</h1>
        <button className="round" aria-label="Mois précédent" onClick={() => shift(-1)}><Icon name="left" /></button>
        <button className="round" aria-label="Mois suivant" onClick={() => shift(1)}><Icon name="right" /></button>
      </header>
      <RequestsBanner />
      <Tabs options={FILTERS} value={filter} onChange={setFilter} />
      <div className="grid">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="dow">{d}</span>)}
        {cells.map((d) => {
          const k = dayKey(d)
          const off = agenda.day(k).allDay.some((i) => i.kind === 'presence' && !i.half) // férié, congé, RTT
          const day = filter === 'budget' ? undefined : special.get(k), sign = signOfDay(on(k).filter((i) => i.kind !== 'presence' && i.kind !== 'reunion'), day), trip = tripOn(k, trips)
          return (
            <button
              key={k}
              className={`cell${d.getMonth() !== month.getMonth() ? ' out' : ''}${off ? ' off' : ''}${k === selected ? ' sel' : ''}${k === today() ? ' now' : ''}`}
              aria-label={[dayLabel(d), day?.title, trip && `voyage : ${trip.trip.name}`].filter(Boolean).join(', ')}
              aria-pressed={k === selected}
              onClick={() => choose(k)}
            >
              {sign && <Mark sign={sign} />}
              <b>{d.getDate()}</b>
              {trip && <span className={`trip-band${trip.first ? ' first' : ''}${trip.last ? ' last' : ''}`} />}
            </button>
          )
        })}
      </div>
      <div className="day-head"><h2 className="day">{dayLabel(keyToDate(selected))}</h2>{away && <button className="link" onClick={() => choose(today())}>Aujourd’hui</button>}</div>
      {trip2 && <button type="button" className="trip-line" onClick={() => openSection('pense')}>🧳 <b>{trip2.trip.name}</b> <span>jour {trip2.n} sur {tripDays(trip2.trip)}</span></button>}
      {(filter === 'sport' || filter === 'tout') && <SportsDown />}
      <QuickAdd where="calendar" date={selected} />
      {shown.length ? (
        <ul className="list">{shown.map((it) => <ItemRow key={it.id} item={it} check={it.kind === 'tache' ? { done: !!it.done, toggle: () => tasks.toggle(it.id) } : undefined} onClick={editor.tap(it)} />)}</ul>
      ) : (
        <Empty>Rien ce jour‑là.</Empty>
      )}
      <button type="button" className="link customize" onClick={() => editor.create('partage')}><Icon name="link" size={18} /> Mon lien de partage</button>
    </div>
  )
}
