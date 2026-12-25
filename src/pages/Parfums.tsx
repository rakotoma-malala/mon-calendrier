import { PerfumeProfileCard } from './PerfumeProfileCard'
import { useEffect, useState } from 'react'
import { useCollection } from '../collections'
import { uid, useStore } from '../store'
import { Choice, Empty, Field, PriceInput, Tabs } from '../components'
import { euros } from '../budget/logic'
import { keyToDate, today } from '../dates'
import type { Perfume } from '../types'
import { dataFile } from '../dataFile'
import { PerfumeOfDay } from '../forms/PerfumeOfDay'
import { Sheet } from '../Sheet'
import { Vitrine } from '../Vitrine'
import { Art } from '../art/Art'
import { flacon } from '../art/flacon'
import { SIZE_GROUPS, sizeGroup } from '../perfumes/size'
import { almostEmpty, bottlesLeft, LEVELS, mlOf } from '../perfumes/level'
import { bySeason, complimentRank, frequency, pricePerWear, topLayerings, wornOn, type Season } from '../perfumes/log'
import { exactMatch, fillEmptyNotes, fromCatalog, norm, planImport, type CatalogEntry, type ImportEntry } from '../perfumes/reconcile'

const SEASONS = ['Printemps', 'Été', 'Automne', 'Hiver']
/** Emoji et teinte de chaque saison */
const SEASON: Record<Season, [string, string]> = { Hiver: ['❄️', 'winter'], Printemps: ['🌷', 'spring'], Été: ['☀️', 'summer'], Automne: ['🍂', 'autumn'] }
const MOMENTS = ['Journée', 'Soirée', 'Bureau', 'Rendez‑vous', 'Sport', 'Occasion spéciale']
type Tab = 'jour' | 'stats' | 'collection' | 'wishlist' | 'finis'
// Recherche souple : chaque mot tapé doit apparaître dans « marque + nom » (pluriels et « and/& » tolérés).
const words = (s: string) => s.toLowerCase().split(/[\s&]+/).map((w) => norm(w).replace(/s$/, '')).filter((w) => w.length > 1 && w !== 'and' && w !== 'et')
const searchCatalog = (catalog: CatalogEntry[], text: string) => {
  const ws = words(text)
  if (!ws.length) return []
  return catalog.filter((c) => { const hay = norm(`${c.brand} ${c.name}`); return ws.every((w) => hay.includes(w)) })
}
/** « mar. 22 déc. » */
const shortDay = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const REBUY = [['oui', '🔁 À racheter'], ['peut-etre', '🤔 Peut‑être'], ['non', '🚫 Pas de rachat']] as const

const blank = (list: Perfume['list']): Perfume => ({
  id: uid(), name: '', brand: '', list, notes: { top: '', heart: '', base: '' }, seasons: [], moments: [], addedAt: today(),
})

function Toggles({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="chips wrap">
      {options.map((o) => (
        <button type="button" key={o} className={value.includes(o) ? 'on' : ''}
          onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>{o}</button>
      ))}
    </div>
  )
}

function Editor({ initial, catalog, onSave, onCancel, onDelete }: { initial: Perfume; catalog: CatalogEntry[]; onSave: (p: Perfume) => void; onCancel: () => void; onDelete?: () => void }) {
  const [p, setP] = useState(initial)
  const [picked, setPicked] = useState(false)
  const matches = picked ? [] : searchCatalog(catalog, p.name).slice(0, 8)
  const set = (patch: Partial<Perfume>) => setP((x) => ({ ...x, ...patch }))
  const note = (k: keyof Perfume['notes'], v: string) => setP((x) => ({ ...x, notes: { ...x.notes, [k]: v } }))
  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault()
      if (!p.name.trim()) return
      // Nom tapé en entier sans toucher la suggestion : on complète quand même depuis la base.
      const c = exactMatch(catalog, p)
      const done = { ...p, name: p.name.trim(), brand: p.brand.trim() || c?.brand || '' }
      onSave(c ? fromCatalog(done, c) : done)
    }}>
      <Field label="Nom"><input value={p.name} onChange={(e) => { setPicked(false); set({ name: e.target.value }) }} placeholder="Nom (ex. Sauvage Elixir) — tape pour chercher" autoFocus /></Field>
      {matches.length > 0 && (
        <ul className="suggest">
          {matches.map((c) => (
            <li key={c.brand + c.name}>
              <button type="button" onClick={() => { setPicked(true); setP((x) => ({ ...x, name: c.name, brand: c.brand, perfumers: c.perfumers || undefined, description: c.description, notes: { ...c.notes }, seasons: [...c.seasons], moments: [...c.moments] })) }}>
                <b>{c.name}</b> <span className="muted">{c.brand}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Field label="Marque"><input value={p.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Marque (ex. Dior)" /></Field>
      <Field label="Nez / parfumeur(s)"><input value={p.perfumers ?? ''} onChange={(e) => set({ perfumers: e.target.value })} placeholder="Nez / parfumeur(s) (ex. François Demachy)" /></Field>
      {p.list === 'collection' && <Field label="Taille"><input value={p.size ?? ''} onChange={(e) => set({ size: e.target.value })} placeholder="Taille (ex. 100 ml, 50 ml, 5 ml, échantillon)" /></Field>}
      {p.list === 'collection' && <Field label="Prix payé en €"><PriceInput value={p.price} onChange={(price) => set({ price })} placeholder="Prix payé en € (pour le prix par porté)" /></Field>}
      {p.list === 'collection' && !!mlOf(p.size) && <>
        <span className="muted">Ce qu’il reste aujourd’hui (facultatif, l’app compte ensuite les jours portés)</span>
        {p.level && p.level.at !== today() && <span className="muted">Noté le {shortDay(p.level.at)} : {LEVELS.find(([part]) => part === p.level!.part)?.[1].toLowerCase()}</span>}
        <Choice options={LEVELS.map(([part, l]) => [String(part), l])} value={p.level?.at === today() ? String(p.level.part) : ''} onChange={(k) => set({ level: { part: Number(k), at: today() } })} />
      </>}
      <Field label="Petite description"><textarea value={p.description ?? ''} onChange={(e) => set({ description: e.target.value })} placeholder="Petite description (ton ressenti, le style…)" /></Field>
      <Field label="Notes de tête"><input value={p.notes.top} onChange={(e) => note('top', e.target.value)} placeholder="Notes de tête (ex. bergamote, poivre)" /></Field>
      <Field label="Notes de cœur"><input value={p.notes.heart} onChange={(e) => note('heart', e.target.value)} placeholder="Notes de cœur (ex. lavande, iris)" /></Field>
      <Field label="Notes de fond"><input value={p.notes.base} onChange={(e) => note('base', e.target.value)} placeholder="Notes de fond (ex. ambre, vanille)" /></Field>
      <span className="muted">Quand le porter</span>
      <Toggles options={SEASONS} value={p.seasons} onChange={(seasons) => set({ seasons })} />
      <Toggles options={MOMENTS} value={p.moments} onChange={(moments) => set({ moments })} />
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}

function Card({ p, left, onEdit, extra }: { p: Perfume; left?: number; onEdit: () => void; extra?: React.ReactNode }) {
  const notes = [['Tête', p.notes.top], ['Cœur', p.notes.heart], ['Fond', p.notes.base]].filter(([, v]) => v)
  return (
    <li className="card perfume">
      <span className="perfume-ph"><Art of={flacon(p, left)} /></span>
      <div className="perfume-body">
        <strong>{p.name}</strong>
        <span className="muted">{[p.brand, p.size, left !== undefined && `reste environ ${Math.round(left * 20) * 5} %`, p.price && euros(p.price)].filter(Boolean).join(' · ')}</span>
        {p.perfumers && <span className="muted">👃 {p.perfumers}</span>}
        {p.description ? <p>{p.description}</p> : !p.notes.top && !p.notes.heart && <p className="muted">Notes à compléter (Modifier).</p>}
        {notes.map(([k, v]) => <span key={k} className="note"><b>{k}</b> {v}</span>)}
        {(p.seasons.length > 0 || p.moments.length > 0) && <span className="muted">{[...p.seasons, ...p.moments].join(' · ')}</span>}
        <div className="row">
          <button className="link" onClick={onEdit}>Modifier</button>
          {extra}
        </div>
      </div>
    </li>
  )
}

export default function Parfums() {
  const { data, update } = useStore()
  const perfumeCol = useCollection('perfumes')
  const [tab, setTab] = useState<Tab>('jour')
  const [editing, setEditing] = useState<Perfume | null>(null)
  /** Flacon touché dans la vitrine */
  const [seen, setSeen] = useState<string>()
  const [list, setList] = useState(false)
  const collection = data.perfumes.filter((p) => p.list === 'collection' && !p.finished)
  const bottles = bottlesLeft(data.perfumes, data.perfumeLog), ending = bottles.filter(almostEmpty), leftOf = (id: string) => bottles.find((x) => x.p.id === id)?.part
  const finis = data.perfumes.filter((p) => p.finished)
  const save = (p: Perfume) => {
    perfumeCol.save(p)
    setEditing(null)
  }
  /** Fiche d'un flacon de la collection, dans la liste ou ouverte depuis la vitrine */
  const owned = (p: Perfume) => <Card key={p.id} p={p} left={leftOf(p.id)} onEdit={() => { setSeen(undefined); setEditing(p) }}
    extra={<button className="link" onClick={() => { if (confirm(`Tu as fini ton flacon de ${p.name} ?`)) { setSeen(undefined); save({ ...p, finished: { date: today(), rebuy: 'peut-etre' } }) } }}>🫙 Flacon fini</button>} />
  const remove = (id: string) => { perfumeCol.remove(id); setEditing(null) }
  const [catalog, setCatalog] = useState<CatalogEntry[]>([])
  useEffect(() => {
    dataFile<{ perfumes?: CatalogEntry[] }>('parfums-catalogue.json').then((j) => setCatalog((c) => [...c, ...(j.perfumes ?? [])])).catch(() => {})
  }, [])
  const [toImport, setToImport] = useState<ImportEntry[]>([])
  useEffect(() => {
    dataFile<{ perfumes?: ImportEntry[] }>('parfums-import.json').then((j) => { setToImport(j.perfumes ?? []); setCatalog((c) => [...(j.perfumes ?? []), ...c]) }).catch(() => {})
  }, [])
  // Déjà importés une fois : si tu en supprimes un, il ne revient pas.
  // (ancien emplacement de la liste, lu une dernière fois ; elle voyage maintenant avec la sauvegarde)
  const DONE = 'mon-calendrier:parfums-importes'
  const plan = planImport(data.perfumes, toImport, data.perfumesImported ?? JSON.parse(localStorage.getItem(DONE) ?? '[]'), (p) => ({ ...p, id: uid(), addedAt: today() }))
  const { missing, incomplete } = plan
  const importAll = () => update((d) => ({ ...d, perfumes: plan.result }))
  // Fiches existantes aux notes vides : complétées depuis la base (sans toucher à ce que tu as saisi).
  useEffect(() => {
    if (!catalog.length) return
    const next = fillEmptyNotes(data.perfumes, catalog)
    if (next.some((x, i) => x !== data.perfumes[i])) update((d) => ({ ...d, perfumes: next }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.length])
  // Import automatique à l'ouverture : pas besoin d'appuyer sur un bouton.
  useEffect(() => {
    if (!toImport.length) return
    if (missing.length || incomplete.length) importAll()
    update((d) => ({ ...d, perfumesImported: plan.done }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toImport])
  const worn = wornOn(data.perfumeLog, today())
  const todayPs = (worn ?? []).map((id) => data.perfumes.find((p) => p.id === id)).filter((p): p is Perfume => !!p)
  const nameOf = (id: string) => data.perfumes.find((p) => p.id === id)?.name ?? '—'
  const history = Object.entries(data.perfumeLog).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14)

  if (editing) {
    return <Editor initial={editing} catalog={catalog} onSave={save} onCancel={() => setEditing(null)}
      onDelete={data.perfumes.some((x) => x.id === editing.id) ? () => remove(editing.id) : undefined} />
  }

  return (
    <>
      <Tabs value={tab} onChange={setTab} options={[['jour', 'Parfum du jour'], ['stats', '📊 Mes habitudes'], ['collection', `Ma collection (${collection.length})`], ['wishlist', `Wishlist (${data.perfumes.filter((p) => p.list === 'wishlist').length})`], ['finis', `Finis (${finis.length})`]]} />

      {(missing.length > 0 || incomplete.length > 0) && (
        <button className="add-wide" onClick={importAll}>
          ⬇️ {missing.length ? `Importer ma garde‑robe Fragrantica (${missing.length} parfums)` : ''}
          {missing.length && incomplete.length ? ' + ' : ''}
          {incomplete.length ? `compléter ${incomplete.length} fiche${incomplete.length > 1 ? 's' : ''}` : ''}
        </button>
      )}

      {tab === 'jour' && (
        <>
          {todayPs.length ? (
            <ul className="list">{todayPs.map((p) => <Card key={p.id} p={p} onEdit={() => setEditing(p)} />)}</ul>
          ) : worn?.length === 0 ? (
            <p className="empty">Pas de parfum aujourd’hui.</p>
          ) : null}
          <PerfumeOfDay />
          {history.length > 0 && (
            <>
              <h2 className="day">Derniers jours</h2>
              <ul className="tasks">
                {history.map(([d]) => { const w = wornOn(data.perfumeLog, d) ?? []; return <li key={d}><span className="muted nowrap">{shortDay(d)}</span><span className="right">{w.length ? w.map(nameOf).join(' + ') : 'Aucun'}</span></li> })}
              </ul>
            </>
          )}
        </>
      )}

      {tab === 'stats' && (() => {
        const all = frequency(data.perfumeLog)
        const max = all[0]?.count ?? 1
        const bar = (id: string, count: number) => (
          <li key={id} className="freq"><span className="grow">{nameOf(id)}</span><span className="freq-bar"><i style={{ width: `${(count / max) * 100}%` }} /></span><b>{count} j</b></li>
        )
        const layers = topLayerings(data.perfumeLog)
        const praised = complimentRank(data.perfumeLog, data.compliments), costs = pricePerWear(data.perfumes, data.perfumeLog)
        return all.length ? (
          <>
            <PerfumeProfileCard catalog={catalog} />
            <h2 className="day">Les plus portés</h2>
            <ul className="tasks">{all.slice(0, 10).map((x) => bar(x.id, x.count))}</ul>
            {praised.length > 0 && <>
              <h2 className="day">Les plus complimentés</h2>
              <ul className="tasks">{praised.slice(0, 5).map((x) => <li key={x.id}><span className="grow">{nameOf(x.id)}</span><b>💬 {x.count}</b></li>)}</ul>
            </>}
            {bottles.length > 0 && <>
              <h2 className="day">Ce qu’il te reste</h2>
              <ul className="tasks">{bottles.slice(0, 8).map((x) => <li key={x.p.id} className="freq"><span className="grow">{x.p.name}<small className="muted block">{x.days ? `encore ${x.days} jour${x.days > 1 ? 's' : ''} environ` : 'sûrement vide'}</small></span><span className="freq-bar"><i style={{ width: `${x.part * 100}%` }} /></span><b>{Math.round(x.part * 100)} %</b></li>)}</ul>
              <p className="muted">Estimation : 5 pschitts par jour porté, flacon plein au départ. Corrige le niveau dans Ma collection › Modifier.</p>
            </>}
            <h2 className="day">Prix par jour porté</h2>
            {costs.length ? <ul className="tasks">{costs.map((x) => <li key={x.item.id}><span className="grow">{x.item.name}</span><span className="muted">{x.days} j</span><b>{euros(x.each)}</b></li>)}</ul>
              : <p className="muted">Ajoute le prix d’un flacon (Ma collection › Modifier) pour voir ce que te coûte chaque jour où tu le portes.</p>}
            <h2 className="day">Par saison</h2>
            <div className="seasons">{bySeason(data.perfumeLog).map(({ season, top }) => (
              <section key={season} className={`season ${SEASON[season][1]}`}>
                <h3>{SEASON[season][0]} {season}</h3>
                {top.length ? <ol>{top.slice(0, 3).map((x) => <li key={x.id}><span>{nameOf(x.id)}</span> <small>{x.count} j</small></li>)}</ol> : <p>Rien porté</p>}
              </section>
            ))}</div>
            {layers.length > 0 && <>
              <h2 className="day">Layerings préférés</h2>
              <ul className="tasks">{layers.slice(0, 5).map((l) => <li key={l.ids.join('+')}><span className="grow">🧪 {l.ids.map(nameOf).join(' + ')}</span><b>{l.count} j</b></li>)}</ul>
            </>}
          </>
        ) : <><PerfumeProfileCard catalog={catalog} /><p className="empty">Note ton parfum du jour quelques jours, et tes habitudes apparaîtront ici.</p></>
      })()}

      {tab === 'finis' && (
        finis.length ? (
          <ul className="list">
            {[...finis].sort((a, b) => ['oui', 'peut-etre', 'non'].indexOf(a.finished!.rebuy) - ['oui', 'peut-etre', 'non'].indexOf(b.finished!.rebuy)).map((p) => (
              <Card key={p.id} p={p} onEdit={() => setEditing(p)} extra={
                <div className="chips wrap rebuy">
                  {REBUY.map(([k, l]) => <button key={k} className={p.finished!.rebuy === k ? 'on' : ''} onClick={() => save({ ...p, finished: { ...p.finished!, rebuy: k } })}>{l}</button>)}
                  {p.finished!.rebuy === 'oui' && <button onClick={() => save({ ...p, finished: undefined, size: undefined, addedAt: today() })}>✓ Racheté</button>}
                </div>} />
            ))}
          </ul>
        ) : <Empty>Aucun flacon terminé. Dans « Ma collection », appuie sur « Flacon fini » quand tu en finis un.</Empty>
      )}

      {(tab === 'collection' || tab === 'wishlist') && (
        <>
          <button className="add-wide" onClick={() => setEditing(blank(tab))}>+ Ajouter {tab === 'collection' ? 'un parfum' : 'à la wishlist'}</button>
          {tab === 'collection' && ending.length > 0 && <p className="card">🫗 <b>Bientôt vide{ending.length > 1 ? 's' : ''} :</b> {ending.slice(0, 5).map((x) => `${x.p.name} (${x.days ? `encore ${x.days} jour${x.days > 1 ? 's' : ''}` : 'sûrement vide'})`).join(', ')}{ending.length > 5 ? ` et ${ending.length - 5} autres` : ''}</p>}
          {tab === 'collection' && collection.length > 0 && <Choice options={[['vitrine', '✨ Vitrine'], ['liste', 'Liste détaillée']]} value={list ? 'liste' : 'vitrine'} onChange={(k) => setList(k === 'liste')} />}
          {tab === 'collection' && collection.length > 0 && !list ? (
            <Vitrine title="Ta vitrine" mine="Mes parfums" count={`${collection.length} parfum${collection.length > 1 ? 's' : ''}`} color="#d6409f" per={4}
              pieces={SIZE_GROUPS.flatMap(([g]) => collection.filter((p) => sizeGroup(p.size) === g).sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name))).map((p) => { const f = flacon(p, leftOf(p.id)); return { id: p.id, name: p.name, art: f, scale: f.scale, onClick: () => setSeen(p.id) } })} />
          ) : data.perfumes.filter((p) => p.list === tab && !p.finished).length ? (
            (tab === 'wishlist' ? [['tout', '']] as const : SIZE_GROUPS).map(([g, label]) => {
              const items = data.perfumes.filter((p) => p.list === tab && !p.finished && (tab === 'wishlist' || sizeGroup(p.size) === g)).sort((a, b) => a.name.localeCompare(b.name))
              return items.length ? (
                <section key={g}>
                  {label && <h2 className="day">{label} · {items.length}</h2>}
                  <ul className="list">
                    {items.map((p) => (
                      tab === 'collection' ? owned(p) : <Card key={p.id} p={p} onEdit={() => setEditing(p)}
                        extra={<button className="link" onClick={() => save({ ...p, list: 'collection', addedAt: today() })}>✓ Je l’ai acheté</button>} />
                    ))}
                  </ul>
                </section>
              ) : null
            })
          ) : (
            <Empty>{tab === 'collection' ? 'Aucun parfum pour l’instant.' : 'Ta wishlist est vide.'}</Empty>
          )}
          {seen && collection.some((p) => p.id === seen) && <Sheet onClose={() => setSeen(undefined)}><ul className="list">{owned(collection.find((p) => p.id === seen)!)}</ul></Sheet>}
        </>
      )}
    </>
  )
}
