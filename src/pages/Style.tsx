// Sneakers et tenues : ce que tu portes aujourd'hui, ta collection, et ce que tu délaisses.
import { useState } from 'react'
import { useStore } from '../store'
import { useCollection } from '../collections'
import { Choice, Empty, Tabs } from '../components'
import { Sheet } from '../Sheet'
import { useToday } from '../clock'
import { span } from '../dates'
import { euros } from '../budget/logic'
import { drawOther } from '../draw'
import { frequency, neglected, pricePerWear, toggleWorn, topLayerings, wornOn } from '../perfumes/log'
import { WEAR_KINDS, WearForm } from '../forms/WearForm'
import { OutfitPick } from '../forms/OutfitPick'
import { Swatch } from '../forms/Swatch'
import { Vitrine } from '../Vitrine'
import { Art } from '../art/Art'
import { piece } from '../art/garderobe'
import type { Piece } from '../art/vitrine'
import { countOf, groupWears, wearName, wearParts, type WearGroup } from '../wardrobe'
import type { Wear } from '../types'

export default function Style() {
  const { data, update } = useStore()
  const { items } = useCollection('wears')
  const day = useToday()
  const [tab, setTab] = useState<'jour' | 'stats' | 'collection'>('jour')
  const [form, setForm] = useState<{ edit?: Wear; copy?: Wear } | null>(null)
  const [seen, setSeen] = useState<string[]>([])
  const [list, setList] = useState(false)
  const worn = wornOn(data.wearLog, day) ?? []
  const toggle = (id: string) => update((d) => ({ ...d, wearLog: toggleWorn(d.wearLog, day, id) }))
  const known = (id: string) => items.find((w) => w.id === id)
  const name = (id: string) => { const w = known(id); return w ? wearName(w) : '—' }
  const forgotten = neglected(items, data.wearLog, day, 21)
  const tip = forgotten.find((x) => x.item.id === seen.at(-1)) ?? forgotten[0]
  const freq = frequency(data.wearLog).filter((x) => known(x.id)), max = freq[0]?.count ?? 1
  const groups = WEAR_KINDS.map(([k, l]) => ({ k, l, list: groupWears(items.filter((w) => w.kind === k)) })).filter((g) => g.list.length)
  const total = (l: WearGroup[]) => l.reduce((n, g) => n + g.total, 0), pieces = total(groups.flatMap((g) => g.list))
  const price = new Map(pricePerWear(items.map((w) => ({ ...w, price: w.price && w.price * countOf(w) })), data.wearLog).map((x) => [x.item.id, x]))
  const chip = (w: Wear, label: string) => <button key={w.id} className={worn.includes(w.id) ? 'on' : ''} aria-label={wearName(w)} aria-pressed={worn.includes(w.id)} onClick={() => toggle(w.id)}><Swatch color={wearParts(w).color} />{label}</button>
  const outfits = topLayerings(data.wearLog).filter((l) => l.ids.every(known))

  return (
    <>
      <Tabs tabs={[['jour', 'Aujourd’hui'], ['stats', 'Mes habitudes'], ['collection', 'Ma collection', pieces]]} value={tab} onChange={setTab} />
      {(tab === 'collection' || !items.length) && <button className="add-wide" onClick={() => setForm({})}>+ Ajouter une pièce</button>}
      {!items.length && <Empty>Ajoute tes paires et tes pièces préférées, puis coche ce que tu portes.</Empty>}

      {tab === 'jour' && items.length > 0 && <>
        {!worn.length && <OutfitPick instead={tip && (
          <section className="card pick" key={tip.item.id}>
            <div className="pick-what">
              <span className="thumb big"><Art of={piece(tip.item)} /></span>
              <p><small>Ça fait longtemps</small><strong>{wearName(tip.item)}</strong><span className="muted">{[tip.item.brand, tip.never ? `jamais porté, ajouté il y a ${span(tip.days)}` : `pas porté depuis ${span(tip.days)}`].filter(Boolean).join(' · ')}</span></p>
            </div>
            <div className="row">
              <button type="button" className="primary grow" onClick={() => toggle(tip.item.id)}>Je le mets</button>
              {forgotten.length > 1 && <button type="button" onClick={() => { const s = seen.length ? seen : [tip.item.id]; setSeen([...s, drawOther(forgotten.map((x) => x.item), s)!.id]) }}>Un autre</button>}
            </div>
          </section>
        )} />}
        <p className="muted">Touche ce que tu portes aujourd’hui.</p>
        {groups.map((g) => (
          <section key={g.k} className="wear-kind">
            <h3>{g.l}</h3>
            <div className="chips wrap">{g.list.map((x) => (x.items.length === 1 ? chip(x.items[0].w, wearName(x.items[0].w)) : (
              <div key={x.key} className="wear-set" role="group" aria-label={x.name}><small>{x.name}</small>{x.items.map((i) => chip(i.w, i.color || 'sans couleur'))}</div>
            )))}</div>
          </section>
        ))}
      </>}

      {tab === 'stats' && items.length > 0 && (freq.length ? <>
        <h2 className="day">Les plus portés</h2>
        <ul className="tasks">{freq.slice(0, 10).map((x) => <li key={x.id} className="freq"><span className="grow">{name(x.id)}</span><span className="freq-bar"><i style={{ width: `${(x.count / max) * 100}%` }} /></span><b>{x.count} j</b></li>)}</ul>
        {forgotten.length > 0 && <><h2 className="day">Délaissés</h2><ul className="tasks">{forgotten.slice(0, 8).map((x) => <li key={x.item.id}><span className="grow">{wearName(x.item)}</span><span className="muted">{x.never ? 'jamais porté' : span(x.days)}</span></li>)}</ul></>}
        {outfits.length > 0 && <><h2 className="day">Tenues préférées</h2><ul className="tasks">{outfits.slice(0, 5).map((l) => <li key={l.ids.join('+')}><span className="grow">{l.ids.map(name).join(' + ')}</span><b>{l.count} j</b></li>)}</ul></>}
        {price.size > 0 && <><h2 className="day">Prix par jour porté</h2><ul className="tasks">{[...price.values()].map((x) => <li key={x.item.id}><span className="grow">{wearName(x.item)}</span><span className="muted">{x.days} j</span><b>{euros(x.each)}</b></li>)}</ul></>}
      </> : <Empty>Coche ce que tu portes quelques jours, et tes habitudes apparaîtront ici.</Empty>)}

      {tab === 'collection' && items.length > 0 && <Choice bar options={[['vitrine', 'Vitrine'], ['liste', 'Liste']]} value={list ? 'liste' : 'vitrine'} onChange={(k) => setList(k === 'liste')} />}
      {tab === 'collection' && !list && ([['sneakers', 'Tes paires', 'Mes paires', 'paire', 3], ['tenues', 'Ton dressing', 'Mon dressing', 'pièce', 4]] as const).map(([k, title, mine, unit, per]) => {
        const l = groups.filter((g) => (g.k === 'sneakers') === (k === 'sneakers')).flatMap((g) => g.list.flatMap((x) => x.items.map((i) => i.w))), n = l.reduce((a, w) => a + countOf(w), 0)
        return l.length > 0 && <Vitrine key={k} title={title} mine={mine} count={`${n} ${unit}${n > 1 ? 's' : ''}`} color="#6a5cf0" per={per} pieces={l.map((w): Piece => ({ id: w.id, name: wearName(w), art: piece(w), onClick: () => setForm({ edit: w }) }))} />
      })}
      {tab === 'collection' && list && groups.map((g) => (
        <section key={g.k}>
          <h2 className="day">{g.l} <small className="muted">{total(g.list)}</small></h2>
          <ul className="tasks">{g.list.map((x) => {
            const one = x.items.length === 1 ? x.items[0].w : undefined, brands = [...new Set(x.items.map((i) => i.w.brand).filter(Boolean))]
            // Une seule pièce, sans couleur : la ligne entière la modifie
            const plain = one && !x.items[0].color ? one : undefined
            /** À copier : la couleur la mieux remplie (marque, prix) */
            const model = [...x.items].sort((a, b) => Number(!!b.w.price) + Number(!!b.w.brand) - Number(!!a.w.price) - Number(!!a.w.brand))[0].w
            const info = [brands.join(', '), x.items.length > 1 && `${x.items.length} couleurs`, x.total > x.items.length && `${x.total} pièces`, one?.price && euros(one.price), one && price.has(one.id) && `${euros(price.get(one.id)!.each)} par jour porté`].filter(Boolean).join(' · ')
            return (
              <li key={x.key} className="wear">
                <div className="wear-head">
                  {plain ? <button type="button" className="line" onClick={() => setForm({ edit: one })}><span><b>{x.name}</b>{countOf(plain) > 1 && <b> ×{countOf(plain)}</b>}{info && <small>{info}</small>}</span></button>
                    : <span className="grow"><b>{x.name}</b>{info && <small>{info}</small>}</span>}
                  <button type="button" className="do" aria-label={`Copier ${x.name}`} onClick={() => setForm({ copy: model })}>Copier</button>
                </div>
                {!plain && <div className="chips wrap">{x.items.map((i) => <button type="button" key={i.w.id} aria-label={`Modifier ${wearName(i.w)}`} onClick={() => setForm({ edit: i.w })}><Swatch color={i.color} />{i.color || 'sans couleur'}{countOf(i.w) > 1 && <b>×{countOf(i.w)}</b>}</button>)}</div>}
              </li>
            )
          })}</ul>
        </section>
      ))}
      {form && <Sheet onClose={() => setForm(null)}><WearForm editing={form.edit} copy={form.copy} onDone={() => setForm(null)} /></Sheet>}
    </>
  )
}
