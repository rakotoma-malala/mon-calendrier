// Restos et lieux : à tester, déjà faits (avec ta note), et un tirage au sort.
import { useState } from 'react'
import { useStore } from '../store'
import { useCollection } from '../collections'
import { useItemEditor } from '../ItemEditor'
import { Empty, Stars } from '../components'
import { Sheet } from '../Sheet'
import { since, today } from '../dates'
import { drawOther } from '../draw'
import { mapsUrl, PLACE_KINDS } from '../places'
import { kindOptions, PlaceForm } from '../forms/PlaceForm'
import type { Place, PlaceKind } from '../types'

export default function Lieux() {
  const { data } = useStore()
  const col = useCollection('places')
  const { create } = useItemEditor()
  const [tab, setTab] = useState<Place['status']>('a-tester')
  const [kind, setKind] = useState<PlaceKind | ''>('')
  const [form, setForm] = useState<Place | 'new' | null>(null)
  const [seen, setSeen] = useState<string[]>([])
  const all = data.places.filter((p) => p.status === tab && (!kind || p.kind === kind))
  // Déjà faits : on ne retire au sort que ce qui t'a plu
  const pool = tab === 'fait' ? all.filter((p) => (p.rating ?? 3) >= 3) : all
  const drawn = pool.find((p) => p.id === seen.at(-1))
  const draw = () => { const p = drawOther(pool, seen); if (p) setSeen([...seen, p.id]) }
  const count = (s: Place['status']) => data.places.filter((p) => p.status === s).length
  const emoji = (p: Place) => PLACE_KINDS[p.kind][0]
  const sorted = [...all].sort((a, b) => (tab === 'fait' ? (b.rating ?? 0) - (a.rating ?? 0) || (b.doneAt ?? '').localeCompare(a.doneAt ?? '') : a.name.localeCompare(b.name)))
  const kinds = kindOptions.filter(([k]) => data.places.some((p) => p.kind === k))
  return (
    <>
      <div className="seg">
        {([['a-tester', `À tester (${count('a-tester')})`], ['fait', `Déjà faits (${count('fait')})`]] as const).map(([k, l]) => <button key={k} className={k === tab ? 'on' : ''} aria-pressed={k === tab} onClick={() => { setTab(k); setSeen([]) }}>{l}</button>)}
      </div>
      {kinds.length > 1 && <div className="chips">{([['', 'Tout'], ...kinds] as [PlaceKind | '', string][]).map(([k, l]) => <button key={k} className={k === kind ? 'on' : ''} aria-pressed={k === kind} onClick={() => { setKind(k); setSeen([]) }}>{l}</button>)}</div>}
      {pool.length > 1 && (drawn ? (
        <section className="card pick" key={drawn.id}>
          <small>On va où ?</small>
          <strong>{emoji(drawn)} {drawn.name}</strong>
          <span className="muted">{[PLACE_KINDS[drawn.kind][1], drawn.where, drawn.rating && '★'.repeat(drawn.rating)].filter(Boolean).join(' · ')}</span>
          <div className="row">
            <button type="button" className="primary grow" onClick={() => create('perso', today(), { title: `${emoji(drawn)} ${drawn.name}` })}>On y va</button>
            <button type="button" onClick={draw}>🎲 Un autre</button>
          </div>
        </section>
      ) : <button className="add-wide primary" onClick={draw}>🎲 On va où ?</button>)}
      <button className="add-wide" onClick={() => setForm('new')}>+ Ajouter un lieu</button>
      {sorted.length ? (
        <ul className="list">
          {sorted.map((p) => (
            <li key={p.id} className="card place">
              <strong>{emoji(p)} {p.name}</strong>
              {(p.where || p.doneAt) && <span className="muted">{[p.where, p.doneAt && `fait ${since(p.doneAt, today())}`].filter(Boolean).join(' · ')}</span>}
              {p.status === 'fait' && <Stars value={p.rating} onChange={(rating) => col.patch(p.id, { rating })} />}
              {p.review && <p>{p.review}</p>}
              <div className="row">
                {p.status === 'a-tester' && <button type="button" onClick={() => { col.patch(p.id, { status: 'fait', doneAt: today() }); setTab('fait') }}>✓ Testé</button>}
                <a className="link" href={mapsUrl(p)} target="_blank" rel="noreferrer">Plans</a>
                <button className="link" onClick={() => setForm(p)}>Modifier</button>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>{tab === 'a-tester' ? 'Note un resto dès qu’on t’en parle, puis laisse le sort choisir.' : 'Les lieux que tu as faits arrivent ici, avec ta note.'}</Empty>}
      {form && <Sheet onClose={() => setForm(null)}><PlaceForm editing={form === 'new' ? undefined : form} onDone={() => setForm(null)} /></Sheet>}
    </>
  )
}
