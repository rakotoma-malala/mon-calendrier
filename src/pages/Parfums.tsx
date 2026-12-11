import { useEffect, useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { dayLabel, keyToDate, today } from '../dates'
import type { Perfume } from '../types'

const SEASONS = ['Printemps', 'Été', 'Automne', 'Hiver']
const MOMENTS = ['Journée', 'Soirée', 'Bureau', 'Rendez‑vous', 'Sport', 'Occasion spéciale']
type Tab = 'jour' | 'collection' | 'wishlist'

/** Photo du flacon : redimensionnée à 480 px et compressée en JPEG pour rester légère dans le stockage du téléphone */
async function compress(file: File): Promise<string> {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 480 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.72)
}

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

function Editor({ initial, onSave, onCancel, onDelete }: { initial: Perfume; onSave: (p: Perfume) => void; onCancel: () => void; onDelete?: () => void }) {
  const [p, setP] = useState(initial)
  const set = (patch: Partial<Perfume>) => setP((x) => ({ ...x, ...patch }))
  const note = (k: keyof Perfume['notes'], v: string) => setP((x) => ({ ...x, notes: { ...x.notes, [k]: v } }))
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); if (p.name.trim()) onSave({ ...p, name: p.name.trim(), brand: p.brand.trim() }) }}>
      <label className="photo-pick">
        {p.photo ? <img src={p.photo} alt="" /> : <span>📷 Ajouter une photo</span>}
        <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ photo: await compress(f) }) }} />
      </label>
      <input value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom (ex. Sauvage Elixir)" />
      <input value={p.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Marque (ex. Dior)" />
      <input value={p.perfumers ?? ''} onChange={(e) => set({ perfumers: e.target.value })} placeholder="Nez / parfumeur(s) (ex. François Demachy)" />
      {p.list === 'collection' && <input value={p.size ?? ''} onChange={(e) => set({ size: e.target.value })} placeholder="Taille (ex. 100 ml, décant 10 ml)" />}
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
      {p.photo ? <img src={p.photo} alt="" /> : <span className="perfume-ph">🌸</span>}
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
  const collection = data.perfumes.filter((p) => p.list === 'collection')
  const save = (p: Perfume) => {
    update((d) => ({ ...d, perfumes: d.perfumes.some((x) => x.id === p.id) ? d.perfumes.map((x) => (x.id === p.id ? p : x)) : [...d.perfumes, p] }))
    setEditing(null)
  }
  const remove = (id: string) => { update((d) => ({ ...d, perfumes: d.perfumes.filter((x) => x.id !== id) })); setEditing(null) }
  const wear = (id: string) => update((d) => ({ ...d, perfumeLog: { ...d.perfumeLog, [today()]: id } }))
  const [toImport, setToImport] = useState<(Omit<Perfume, 'id' | 'addedAt'> & { aliases?: string[]; replaces?: { top: string } })[]>([])
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/parfums-import.json`).then((r) => r.json()).then((j) => setToImport(j.perfumes ?? [])).catch(() => {})
  }, [])
  const key = (p: { name: string; brand: string }) => `${p.brand}|${p.name}`.toLowerCase()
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
    return <Editor initial={editing} onSave={save} onCancel={() => setEditing(null)}
      onDelete={data.perfumes.some((x) => x.id === editing.id) ? () => remove(editing.id) : undefined} />
  }

  const tip = suggest(collection, data.perfumeLog)
  return (
    <>
      <div className="chips">
        {([['jour', 'Parfum du jour'], ['collection', `Ma collection (${collection.length})`], ['wishlist', `Wishlist (${data.perfumes.length - collection.length})`]] as const).map(([k, l]) => (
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
          ) : (
            <p className="empty">{collection.length ? 'Choisis le parfum que tu portes aujourd’hui :' : 'Ajoute d’abord tes parfums dans « Ma collection ».'}</p>
          )}
          {!todayP && tip && <p className="muted">💡 Suggestion du jour : <b>{tip.name}</b> (de saison, et pas porté depuis un moment)</p>}
          {collection.length > 0 && (
            <div className="chips wrap">
              {collection.map((p) => <button key={p.id} className={p.id === todayId ? 'on' : ''} onClick={() => wear(p.id)}>{p.name}</button>)}
            </div>
          )}
          {history.length > 0 && (
            <>
              <h2 className="day">Derniers jours</h2>
              <ul className="tasks">
                {history.map(([d, id]) => <li key={d}><span className="grow">{dayLabel(keyToDate(d))}</span>{data.perfumes.find((p) => p.id === id)?.name ?? '—'}</li>)}
              </ul>
            </>
          )}
        </>
      )}

      {tab !== 'jour' && (
        <>
          <button className="add-wide" onClick={() => setEditing(blank(tab))}>+ Ajouter {tab === 'collection' ? 'un parfum' : 'à la wishlist'}</button>
          {data.perfumes.filter((p) => p.list === tab).length ? (
            <ul className="list">
              {data.perfumes.filter((p) => p.list === tab).map((p) => (
                <Card key={p.id} p={p} onEdit={() => setEditing(p)}
                  extra={tab === 'wishlist' && <button className="link" onClick={() => save({ ...p, list: 'collection', addedAt: today() })}>✓ Je l’ai acheté</button>} />
              ))}
            </ul>
          ) : (
            <Empty>{tab === 'collection' ? 'Aucun parfum pour l’instant.' : 'Ta wishlist est vide.'}</Empty>
          )}
        </>
      )}
    </>
  )
}
