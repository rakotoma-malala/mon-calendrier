// Sneakers et tenues : ce que tu portes aujourd'hui, ta collection, et ce que tu délaisses.
import { useState } from 'react'
import { useStore } from '../store'
import { useCollection } from '../collections'
import { Empty } from '../components'
import { Sheet } from '../Sheet'
import { useToday } from '../clock'
import { span } from '../dates'
import { euros } from '../budget/logic'
import { drawOther } from '../draw'
import { frequency, neglected, pricePerWear, toggleWorn, topLayerings, wornOn } from '../perfumes/log'
import { WEAR_KINDS, WearForm } from '../forms/WearForm'
import type { Wear } from '../types'
import { Line } from './Pense'

export default function Style() {
  const { data, update } = useStore()
  const { items } = useCollection('wears')
  const day = useToday()
  const [tab, setTab] = useState<'jour' | 'stats' | 'collection'>('jour')
  const [form, setForm] = useState<{ edit?: Wear; copy?: Wear } | null>(null)
  const [seen, setSeen] = useState<string[]>([])
  const worn = wornOn(data.wearLog, day) ?? []
  const toggle = (id: string) => update((d) => ({ ...d, wearLog: toggleWorn(d.wearLog, day, id) }))
  const known = (id: string) => items.find((w) => w.id === id)
  const name = (id: string) => known(id)?.name ?? '—'
  const forgotten = neglected(items, data.wearLog, day, 21)
  const tip = forgotten.find((x) => x.item.id === seen.at(-1)) ?? forgotten[0]
  const freq = frequency(data.wearLog).filter((x) => known(x.id)), max = freq[0]?.count ?? 1
  const groups = WEAR_KINDS.map(([k, l]) => ({ k, l, list: items.filter((w) => w.kind === k).sort((a, b) => a.name.localeCompare(b.name)) })).filter((g) => g.list.length)
  const price = new Map(pricePerWear(items, data.wearLog).map((x) => [x.item.id, x]))
  const outfits = topLayerings(data.wearLog).filter((l) => l.ids.every(known))

  return (
    <>
      <div className="chips">{([['jour', 'Aujourd’hui'], ['stats', '📊 Mes habitudes'], ['collection', `Ma collection (${items.length})`]] as const).map(([k, l]) => <button key={k} className={k === tab ? 'on' : ''} aria-pressed={k === tab} onClick={() => setTab(k)}>{l}</button>)}</div>
      {(tab === 'collection' || !items.length) && <button className="add-wide" onClick={() => setForm({})}>+ Ajouter une pièce</button>}
      {!items.length && <Empty>Ajoute tes paires et tes pièces préférées, puis coche ce que tu portes.</Empty>}

      {tab === 'jour' && items.length > 0 && <>
        {!worn.length && tip && (
          <section className="card pick" key={tip.item.id}>
            <small>Ça fait longtemps</small>
            <strong>{tip.item.name}</strong>
            <span className="muted">{[tip.item.brand, tip.never ? `jamais porté, ajouté il y a ${span(tip.days)}` : `pas porté depuis ${span(tip.days)}`].filter(Boolean).join(' · ')}</span>
            <div className="row">
              <button type="button" className="primary grow" onClick={() => toggle(tip.item.id)}>Je le mets</button>
              {forgotten.length > 1 && <button type="button" onClick={() => { const s = seen.length ? seen : [tip.item.id]; setSeen([...s, drawOther(forgotten.map((x) => x.item), s)!.id]) }}>🎲 Un autre</button>}
            </div>
          </section>
        )}
        <p className="muted">Touche ce que tu portes aujourd’hui.</p>
        {groups.map((g) => (
          <section key={g.k}>
            <h2 className="day">{g.l}</h2>
            <div className="chips wrap">{g.list.map((w) => <button key={w.id} className={worn.includes(w.id) ? 'on' : ''} aria-pressed={worn.includes(w.id)} onClick={() => toggle(w.id)}>{w.name}</button>)}</div>
          </section>
        ))}
      </>}

      {tab === 'stats' && items.length > 0 && (freq.length ? <>
        <h2 className="day">Les plus portés</h2>
        <ul className="tasks">{freq.slice(0, 10).map((x) => <li key={x.id} className="freq"><span className="grow">{name(x.id)}</span><span className="freq-bar"><i style={{ width: `${(x.count / max) * 100}%` }} /></span><b>{x.count} j</b></li>)}</ul>
        {forgotten.length > 0 && <><h2 className="day">Délaissés</h2><ul className="tasks">{forgotten.slice(0, 8).map((x) => <li key={x.item.id}><span className="grow">{x.item.name}</span><span className="muted">{x.never ? 'jamais porté' : span(x.days)}</span></li>)}</ul></>}
        {outfits.length > 0 && <><h2 className="day">Tenues préférées</h2><ul className="tasks">{outfits.slice(0, 5).map((l) => <li key={l.ids.join('+')}><span className="grow">{l.ids.map(name).join(' + ')}</span><b>{l.count} j</b></li>)}</ul></>}
        {price.size > 0 && <><h2 className="day">Prix par jour porté</h2><ul className="tasks">{[...price.values()].map((x) => <li key={x.item.id}><span className="grow">{x.item.name}</span><span className="muted">{x.days} j</span><b>{euros(x.each)}</b></li>)}</ul></>}
      </> : <Empty>Coche ce que tu portes quelques jours, et tes habitudes apparaîtront ici.</Empty>)}

      {tab === 'collection' && groups.map((g) => (
        <section key={g.k}>
          <h2 className="day">{g.l} · {g.list.length}</h2>
          <ul className="tasks">{g.list.map((w) => <Line key={w.id} title={w.name} detail={[w.brand, w.price && euros(w.price), price.has(w.id) && `${euros(price.get(w.id)!.each)} par jour porté`].filter(Boolean).join(' · ') || undefined} onOpen={() => setForm({ edit: w })}>
            <button type="button" className="do" aria-label={`Copier ${w.name}`} onClick={() => setForm({ copy: w })}>Copier</button>
          </Line>)}</ul>
        </section>
      ))}
      {form && <Sheet onClose={() => setForm(null)}><WearForm editing={form.edit} copy={form.copy} onDone={() => setForm(null)} /></Sheet>}
    </>
  )
}
