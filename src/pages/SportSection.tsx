import { useState } from 'react'
import { useStore } from '../store'
import { agendaItems } from '../agenda'
import { Empty, ItemRow } from '../components'
import { dayLabel } from '../dates'
import Lineup from './Lineup'

export default function SportSection({ section }: { section: 'foot' | 'esport' | 'moto' }) {
  const { sports, sportsUpdatedAt } = useStore()
  const [tag, setTag] = useState('all')
  const [open, setOpen] = useState<string | null>(null)
  const byId = new Map(sports.map((s) => [s.id, s]))
  const row = (i: (typeof items)[number]) => {
    const maps = byId.get(i.id)?.maps
    if (section === 'esport' && maps?.length) return (
      <div key={i.id}>
        <ItemRow item={{ ...i, detail: `${i.detail ?? ''} · ${open === i.id ? '▾' : '▸'} ${maps.length} map${maps.length > 1 ? 's' : ''}` }} onClick={() => setOpen(open === i.id ? null : i.id)} />
        {open === i.id && (
          <ul className="maps">
            {maps.map(([m, a, b], k) => (
              <li key={k} className={a > b ? 'win' : 'loss'}>
                <span>{a > b ? '✅' : '❌'} Map {k + 1} · {m}</span>
                <strong>{a}–{b}</strong>
              </li>
            ))}
            <li className="total"><span>Résultat final</span><strong>{byId.get(i.id)?.result}</strong></li>
          </ul>
        )}
      </div>
    )
    return section === 'foot' ? (
      <div key={i.id}>
        <ItemRow item={{ ...i, detail: `${i.detail ?? ''} · ${open === i.id ? '▾' : '▸'} compos` }} onClick={() => setOpen(open === i.id ? null : i.id)} />
        {open === i.id && <Lineup start={i.start} />}
      </div>
    ) : <ItemRow key={i.id} item={i} />
  }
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
      {upcoming.length ? <ul className="list">{upcoming.map(row)}</ul> : <Empty>Aucun événement à venir.</Empty>}
      <h2 className="day">Résultats</h2>
      {past.length ? <ul className="list">{past.map(row)}</ul> : <Empty>Pas encore de résultats.</Empty>}
      {sportsUpdatedAt && <p className="muted">Mis à jour : {dayLabel(new Date(sportsUpdatedAt))}</p>}
    </>
  )
}
