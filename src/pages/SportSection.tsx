import { useState } from 'react'
import { useStore } from '../store'
import { agendaItems } from '../agenda'
import { Empty, ItemRow } from '../components'
import { dayLabel } from '../dates'

export default function SportSection({ section }: { section: 'foot' | 'esport' | 'moto' }) {
  const { sports, sportsUpdatedAt } = useStore()
  const [tag, setTag] = useState('all')
  const mine = sports.filter((s) => s.section === section)
  const tags = [...new Set(mine.map((s) => s.tag).filter(Boolean))] as string[]
  const shown = mine.filter((s) => tag === 'all' || s.tag === tag)
  const now = new Date().toISOString()
  const items = agendaItems([], shown)
  const upcoming = items.filter((i) => i.start >= now)
  const past = items.filter((i) => i.start < now).reverse()

  return (
    <>
      {tags.length > 1 && (
        <div className="chips">
          {['all', ...tags].map((t) => (
            <button key={t} className={t === tag ? 'on' : ''} onClick={() => setTag(t)}>
              {t === 'all' ? 'Tout' : t}
            </button>
          ))}
        </div>
      )}
      <h2 className="day">À venir</h2>
      {upcoming.length ? <ul className="list">{upcoming.map((i) => <ItemRow key={i.id} item={i} />)}</ul> : <Empty>Aucun événement à venir.</Empty>}
      <h2 className="day">Résultats</h2>
      {past.length ? <ul className="list">{past.map((i) => <ItemRow key={i.id} item={i} />)}</ul> : <Empty>Pas encore de résultats.</Empty>}
      {sportsUpdatedAt && <p className="muted">Mis à jour : {dayLabel(new Date(sportsUpdatedAt))}</p>}
    </>
  )
}
