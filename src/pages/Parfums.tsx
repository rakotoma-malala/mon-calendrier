import { useEffect, useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { dayLabel, keyToDate, today } from '../dates'
import type { Perfume } from '../types'

const SEASONS = ['Printemps', 'Été', 'Automne', 'Hiver']
const MOMENTS = ['Journée', 'Soirée', 'Bureau', 'Rendez‑vous', 'Sport', 'Occasion spéciale']
type Tab = 'jour' | 'collection' | 'wishlist' | 'finis'
type CatalogEntry = Pick<Perfume, 'name' | 'brand' | 'perfumers' | 'description' | 'notes' | 'seasons' | 'moments'>
const norm = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
// Recherche souple : chaque mot tapé doit apparaître dans « marque + nom » (pluriels et « and/& » tolérés).
const words = (s: string) => s.toLowerCase().split(/[\s&]+/).map((w) => norm(w).replace(/s$/, '')).filter((w) => w.length > 1 && w !== 'and' && w !== 'et')
const searchCatalog = (catalog: CatalogEntry[], text: string) => {
  const ws = words(text)
  if (!ws.length) return []
  return catalog.filter((c) => { const hay = norm(`${c.brand} ${c.name}`); return ws.every((w) => hay.includes(w)) })
}
/** Fiche du catalogue correspondant exactement au nom (et à la marque si elle est remplie) */
const exactMatch = (catalog: CatalogEntry[], p: { name: string; brand: string }) =>
  catalog.find((c) => norm(c.name) === norm(p.name) && (!p.brand.trim() || norm(c.brand).includes(norm(p.brand)) || norm(p.brand).includes(norm(c.brand))))
const fromCatalog = (x: Perfume, c: CatalogEntry): Perfume => ({
  ...x,
  perfumers: x.perfumers || c.perfumers || undefined,
  description: x.description || c.description,
  notes: { top: x.notes.top || c.notes.top, heart: x.notes.heart || c.notes.heart, base: x.notes.base || c.notes.base },
  seasons: x.seasons.length ? x.seasons : [...c.seasons],
  moments: x.moments.length ? x.moments : [...c.moments],
})
/** Rangement par taille : « échantillon » écrit → Échantillons ; sinon selon les mL */
const SIZE_GROUPS = [
  ['grand', '🧴 Grand format (100 mL et +)'],
  ['petit', '🫙 Petit format (30–50 mL)'],
  ['mini', '🔹 Miniatures (moins de 10 mL)'],
  ['echantillon', '🧪 Échantillons'],
  ['inconnu', '❔ Taille non précisée'],
] as const
export function sizeGroup(size?: string): (typeof SIZE_GROUPS)[number][0] {
  const s = (size ?? '').toLowerCase()
  if (/[ée]chantillon|sample/.test(s)) return 'echantillon'
  const ml = Number(s.replace(',', '.').match(/(\d+(?:\.\d+)?)\s*m?l/)?.[1] ?? s.match(/\d+/)?.[0])
  if (!ml) return 'inconnu'
  if (ml < 10) return 'mini'
  if (ml < 100) return 'petit'
  return 'grand'
}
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
      <input value={p.name} onChange={(e) => { setPicked(false); set({ name: e.target.value }) }} placeholder="Nom (ex. Sauvage Elixir) — tape pour chercher" autoFocus />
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
      <input value={p.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Marque (ex. Dior)" />
      <input value={p.perfumers ?? ''} onChange={(e) => set({ perfumers: e.target.value })} placeholder="Nez / parfumeur(s) (ex. François Demachy)" />
      {p.list === 'collection' && <input value={p.size ?? ''} onChange={(e) => set({ size: e.target.value })} placeholder="Taille (ex. 100 ml, 50 ml, 5 ml, échantillon)" />}
      <textarea value={p.description ?? ''} onChange={(e) => set({ description: e.target.value })} placeholder="Petite description (ton ressenti, le style…)" />
      <input value={p.notes.top} onChange={(e) => note('top', e.target.value)} placeholder="Notes de tête (ex. bergamote, poivre)" />
      <input value={p.notes.heart} onChange={(e) => note('heart', e.target.value)} placeholder="Notes de cœur (ex. lavande, iris)" />
      <input value={p.notes.base} onChange={(e) => note('base', e.target.value)} placeholder="Notes de fond (ex. ambre, vanille)" />
      <span className="muted">Quand le porter</span>
      <Toggles options={SEASONS} value={p.seasons} onChange={(seasons) => set({ seasons })} />
      <Toggles options={MOMENTS} value={p.moments} onChange={(moments) => set({ moments })} />
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => confirm('Supprimer ce parfum ?') && onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}

function Card({ p, onEdit, extra }: { p: Perfume; onEdit: () => void; extra?: React.ReactNode }) {
  const notes = [['Tête', p.notes.top], ['Cœur', p.notes.heart], ['Fond', p.notes.base]].filter(([, v]) => v)
  return (
    <li className="card perfume">
      <span className="perfume-ph">🌸</span>
      <div className="perfume-body">
        <strong>{p.name}</strong>
        <span className="muted">{[p.brand, p.size].filter(Boolean).join(' · ')}</span>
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

/** Suggestion simple : saison actuelle + parfum le moins porté récemment */
function suggest(all: Perfume[], log: Record<string, string>) {
  const m = new Date().getMonth()
  const season = ['Hiver', 'Hiver', 'Printemps', 'Printemps', 'Printemps', 'Été', 'Été', 'Été', 'Automne', 'Automne', 'Automne', 'Hiver'][m]
  const lastWorn = (id: string) => Object.entries(log).filter(([, v]) => v === id).map(([k]) => k).sort().pop() ?? ''
  return [...all]
    .sort((a, b) => Number(b.seasons.includes(season)) - Number(a.seasons.includes(season)) || lastWorn(a.id).localeCompare(lastWorn(b.id)))[0]
}

export default function Parfums() {
  const { data, update } = useStore()
  const [tab, setTab] = useState<Tab>('jour')
  const [editing, setEditing] = useState<Perfume | null>(null)
  const collection = data.perfumes.filter((p) => p.list === 'collection' && !p.finished)
  const finis = data.perfumes.filter((p) => p.finished)
  const save = (p: Perfume) => {
    update((d) => ({ ...d, perfumes: d.perfumes.some((x) => x.id === p.id) ? d.perfumes.map((x) => (x.id === p.id ? p : x)) : [...d.perfumes, p] }))
    setEditing(null)
  }
  const remove = (id: string) => { update((d) => ({ ...d, perfumes: d.perfumes.filter((x) => x.id !== id) })); setEditing(null) }
  const wear = (id: string) => update((d) => ({ ...d, perfumeLog: { ...d.perfumeLog, [today()]: id } }))
  const [catalog, setCatalog] = useState<CatalogEntry[]>([])
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/parfums-catalogue.json`).then((r) => r.json()).then((j) => setCatalog((c) => [...c, ...(j.perfumes ?? [])])).catch(() => {})
  }, [])
  const [toImport, setToImport] = useState<(Omit<Perfume, 'id' | 'addedAt'> & { aliases?: string[]; replaces?: { top: string } })[]>([])
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/parfums-import.json`).then((r) => r.json()).then((j) => { setToImport(j.perfumes ?? []); setCatalog((c) => [...(j.perfumes ?? []), ...c]) }).catch(() => {})
  }, [])
  // Comparaison souple sur le nom seul (sans accents, majuscules ni ponctuation) : retrouve tes fiches même si la marque est écrite autrement.
  const key = (p: { name: string; brand: string }) => p.name.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
  const keys = (p: (typeof toImport)[number]) => [key(p), ...(p.aliases ?? []).map((a) => key({ name: a, brand: p.brand }))]
  const findOwn = (p: (typeof toImport)[number]) => data.perfumes.find((x) => keys(p).includes(key(x)))
  // Déjà importés une fois : si tu en supprimes un, il ne revient pas.
  const DONE = 'mon-calendrier:parfums-importes'
  const done: string[] = JSON.parse(localStorage.getItem(DONE) ?? '[]')
  const missing = toImport.filter((p) => !findOwn(p) && !done.includes(key(p)))
  // Fiches déjà là mais incomplètes : on ne remplit que les champs vides, jamais ce que tu as saisi.
  const fill = (x0: Perfume, p: (typeof toImport)[number]): Perfume => {
    // Fiche corrigée (ex. EDP → Extrait) : on remplace seulement si les notes sont encore les anciennes importées.
    const old = p.replaces && x0.notes.top === p.replaces.top
    const x = old ? { ...x0, name: p.name, description: p.description, notes: p.notes } : x0
    return {
    ...x,
    perfumers: x.perfumers || p.perfumers,
    name: x.name === (p.aliases ?? []).find((a) => a.toLowerCase() === x.name.toLowerCase()) ? p.name : x.name,
    description: x.description || p.description,
    notes: { top: x.notes.top || p.notes.top, heart: x.notes.heart || p.notes.heart, base: x.notes.base || p.notes.base },
    seasons: x.seasons.length ? x.seasons : p.seasons,
    moments: x.moments.length ? x.moments : p.moments,
  }}
  const incomplete = toImport.filter((p) => { const x = findOwn(p); return x && JSON.stringify(fill(x, p)) !== JSON.stringify(x) })
  const importAll = () =>
    update((d) => ({
      ...d,
      perfumes: [
        ...d.perfumes.map((x) => { const p = toImport.find((q) => keys(q).includes(key(x))); return p ? fill(x, p) : x }),
        ...missing.map(({ aliases: _a, replaces: _r, ...p }) => ({ ...p, id: uid(), addedAt: today() })),
      ],
    }))
  // Fiches existantes aux notes vides : complétées depuis la base (sans toucher à ce que tu as saisi).
  useEffect(() => {
    if (!catalog.length) return
    const next = data.perfumes.map((x) => { const c = !x.notes.top && !x.notes.heart && !x.notes.base ? exactMatch(catalog, x) : undefined; return c ? fromCatalog(x, c) : x })
    if (next.some((x, i) => x !== data.perfumes[i])) update((d) => ({ ...d, perfumes: next }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.length])
  // Import automatique à l'ouverture : pas besoin d'appuyer sur un bouton.
  useEffect(() => {
    if (!toImport.length) return
    if (missing.length || incomplete.length) importAll()
    localStorage.setItem(DONE, JSON.stringify([...new Set([...done, ...toImport.map(key)])]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toImport])
  const todayId = data.perfumeLog[today()]
  const todayP = data.perfumes.find((p) => p.id === todayId)
  const history = Object.entries(data.perfumeLog).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14)

  if (editing) {
    return <Editor initial={editing} catalog={catalog} onSave={save} onCancel={() => setEditing(null)}
      onDelete={data.perfumes.some((x) => x.id === editing.id) ? () => remove(editing.id) : undefined} />
  }

  const tip = suggest(collection, data.perfumeLog)
  return (
    <>
      <div className="chips">
        {([['jour', 'Parfum du jour'], ['collection', `Ma collection (${collection.length})`], ['wishlist', `Wishlist (${data.perfumes.filter((p) => p.list === 'wishlist').length})`], ['finis', `Finis (${finis.length})`]] as const).map(([k, l]) => (
          <button key={k} className={k === tab ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {(missing.length > 0 || incomplete.length > 0) && (
        <button className="add-wide" onClick={importAll}>
          ⬇️ {missing.length ? `Importer ma garde‑robe Fragrantica (${missing.length} parfums)` : ''}
          {missing.length && incomplete.length ? ' + ' : ''}
          {incomplete.length ? `compléter ${incomplete.length} fiche${incomplete.length > 1 ? 's' : ''}` : ''}
        </button>
      )}

      {tab === 'jour' && (
        <>
          {todayP ? (
            <ul className="list"><Card p={todayP} onEdit={() => setEditing(todayP)} /></ul>
          ) : todayId === 'aucun' ? (
            <p className="empty">Pas de parfum aujourd’hui.</p>
          ) : (
            <p className="empty">{collection.length ? 'Choisis le parfum que tu portes aujourd’hui :' : 'Ajoute d’abord tes parfums dans « Ma collection ».'}</p>
          )}
          {!todayId && tip && <p className="muted">💡 Suggestion du jour : <b>{tip.name}</b> (de saison, et pas porté depuis un moment)</p>}
          {collection.length > 0 && (
            <div className="chips wrap">
              <button className={todayId === 'aucun' ? 'on' : ''} onClick={() => wear('aucun')}>🚫 Aucun</button>
              {collection.map((p) => <button key={p.id} className={p.id === todayId ? 'on' : ''} onClick={() => wear(p.id)}>{p.name}</button>)}
            </div>
          )}
          {history.length > 0 && (
            <>
              <h2 className="day">Derniers jours</h2>
              <ul className="tasks">
                {history.map(([d, id]) => <li key={d}><span className="grow">{dayLabel(keyToDate(d))}</span>{id === 'aucun' ? 'Aucun' : data.perfumes.find((p) => p.id === id)?.name ?? '—'}</li>)}
              </ul>
            </>
          )}
        </>
      )}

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
          {data.perfumes.filter((p) => p.list === tab && !p.finished).length ? (
            (tab === 'wishlist' ? [['tout', '']] as const : SIZE_GROUPS).map(([g, label]) => {
              const items = data.perfumes.filter((p) => p.list === tab && !p.finished && (tab === 'wishlist' || sizeGroup(p.size) === g)).sort((a, b) => a.name.localeCompare(b.name))
              return items.length ? (
                <section key={g}>
                  {label && <h2 className="day">{label} · {items.length}</h2>}
                  <ul className="list">
                    {items.map((p) => (
                      <Card key={p.id} p={p} onEdit={() => setEditing(p)}
                        extra={tab === 'wishlist'
                          ? <button className="link" onClick={() => save({ ...p, list: 'collection', addedAt: today() })}>✓ Je l’ai acheté</button>
                          : <button className="link" onClick={() => confirm(`Tu as fini ton flacon de ${p.name} ?`) && save({ ...p, finished: { date: today(), rebuy: 'peut-etre' } })}>🫙 Flacon fini</button>} />
                    ))}
                  </ul>
                </section>
              ) : null
            })
          ) : (
            <Empty>{tab === 'collection' ? 'Aucun parfum pour l’instant.' : 'Ta wishlist est vide.'}</Empty>
          )}
        </>
      )}
    </>
  )
}
