import { useState } from 'react'
import { useCollection } from '../collections'
import { uid, useStore } from '../store'
import { Empty, Field, Tabs } from '../components'
import { today } from '../dates'
import { useDataFile } from '../dataFile'
import type { Lego as LegoSet, LegoStatus } from '../types'

const STATUS: [LegoStatus, string][] = [
  ['a-construire', '📦 À construire'],
  ['en-cours', '🔨 En cours'],
  ['construit', '✅ Construit'],
  ['range', '🗃️ Démonté / rangé'],
  ['wishlist', '⭐ Wishlist'],
]
const label = (s: LegoStatus) => STATUS.find(([k]) => k === s)![1]
type CatalogSet = [num: string, name: string, year: number, theme: string, pieces: number]
const norm = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
// Les noms viennent de Rebrickable (en anglais) : on traduit les mots français courants pour la recherche.
const FR_EN: Record<string, string> = {
  faucon: 'falcon', chateau: 'castle', maison: 'house', voiture: 'car', camion: 'truck', bateau: 'ship', navire: 'ship', avion: 'plane',
  train: 'train', gare: 'station', ecole: 'school', fleur: 'flower', fleurs: 'flowers', bouquet: 'bouquet', arbre: 'tree', dragon: 'dragon',
  chevalier: 'knight', chevaliers: 'knights', lion: 'lion', pirate: 'pirate', etoile: 'star', noir: 'black', blanc: 'white', rouge: 'red',
  bleu: 'blue', vert: 'green', grand: 'great', petit: 'small', fusee: 'rocket', navette: 'shuttle', velo: 'bike', moto: 'motorcycle',
  pompiers: 'fire', police: 'police', hopital: 'hospital', zoo: 'zoo', ferme: 'farm', parc: 'park', manege: 'carousel', foire: 'fair',
  tour: 'tower', pont: 'bridge', temple: 'temple', jardin: 'garden', cafe: 'cafe', boulangerie: 'bakery', librairie: 'bookshop',
  cinema: 'cinema', musee: 'museum', vaisseau: 'ship', etoiles: 'star', destroyer: 'destroyer', chasseur: 'fighter', casque: 'helmet',
  poudlard: 'hogwarts', anneau: 'ring', anneaux: 'rings', comte: 'shire', bonsai: 'bonsai', orchidee: 'orchid', rose: 'rose',
  tournesol: 'sunflower', tulipe: 'tulip', cerisier: 'cherry', sapin: 'christmas', noel: 'christmas', village: 'village', hiver: 'winter',
}
function search(cat: CatalogSet[], text: string) {
  const q = norm(text.split(/\s+/).map((w) => FR_EN[norm(w)] ?? w).join(' '))
  if (q.length < 2) return []
  const byNum = /^\d+$/.test(q)
  return cat
    .filter(([num, name]) => (byNum ? num.startsWith(q) : norm(name).includes(q)))
    .sort((a, b) => (byNum ? a[0].length - b[0].length : 0) || b[2] - a[2])
    .slice(0, 8)
}

const blank = (): LegoSet => ({ id: uid(), name: '', status: 'a-construire', addedAt: today() })

function Editor({ initial, onSave, onCancel, onDelete }: { initial: LegoSet; onSave: (l: LegoSet) => void; onCancel: () => void; onDelete?: () => void }) {
  const [l, setL] = useState(initial)
  const set = (patch: Partial<LegoSet>) => setL((x) => ({ ...x, ...patch }))
  const { data: cat = [], failed } = useDataFile<CatalogSet[]>('lego-sets.json')
  const [query, setQuery] = useState('')
  const results = search(cat, query)
  const pick = ([num, name, year, theme, pieces]: CatalogSet) => { set({ name, setNumber: num, year, theme, pieces }); setQuery('') }
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); if (l.name.trim()) onSave({ ...l, name: l.name.trim() }) }}>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={failed ? '🔎 Catalogue injoignable : remplis à la main' : cat.length ? '🔎 Chercher un set (n° ou nom)' : '🔎 Catalogue en chargement…'} autoFocus />
      {results.length > 0 && (
        <ul className="suggest">
          {results.map((r) => (
            <li key={r[0]}><button type="button" onClick={() => pick(r)}><b>{r[1]}</b> <span className="muted">#{r[0]} · {r[3]} · {r[2]} · {r[4]} pièces</span></button></li>
          ))}
        </ul>
      )}
      <Field label="Nom"><input value={l.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom (ex. Faucon Millenium)" /></Field>
      <Field label="N° du set"><input value={l.setNumber ?? ''} onChange={(e) => set({ setNumber: e.target.value })} placeholder="N° du set (ex. 75192)" inputMode="numeric" /></Field>
      <Field label="Gamme"><input value={l.theme ?? ''} onChange={(e) => set({ theme: e.target.value })} placeholder="Gamme (ex. Star Wars, Technic, Icons)" /></Field>
      <Field label="Nombre de pièces"><input value={l.pieces ?? ''} onChange={(e) => set({ pieces: e.target.value ? Number(e.target.value) : undefined })} placeholder="Nombre de pièces" inputMode="numeric" /></Field>
      <select value={l.status} onChange={(e) => set({ status: e.target.value as LegoStatus })}>
        {STATUS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
      <Field label="Note"><textarea value={l.note ?? ''} onChange={(e) => set({ note: e.target.value })} placeholder="Note (où il est exposé, pièces manquantes…)" /></Field>
      <div className="row">
        <button>Enregistrer</button>
        <button type="button" onClick={onCancel}>Annuler</button>
        {onDelete && <button type="button" className="danger" onClick={() => onDelete()}>Supprimer</button>}
      </div>
    </form>
  )
}

export default function Lego() {
  const { data } = useStore()
  const legoCol = useCollection('legos')
  const [editing, setEditing] = useState<LegoSet | null>(null)
  const [filter, setFilter] = useState<LegoStatus | 'tous'>('tous')
  const legos = data.legos ?? []
  const save = (l: LegoSet) => {
    legoCol.save(l)
    setEditing(null)
  }
  const setStatus = (id: string, status: LegoStatus) => legoCol.patch(id, { status })

  if (editing) {
    return <Editor initial={editing} onSave={save} onCancel={() => setEditing(null)}
      onDelete={legos.some((x) => x.id === editing.id) ? () => { legoCol.remove(editing.id); setEditing(null) } : undefined} />
  }

  const owned = legos.filter((l) => l.status !== 'wishlist')
  const count = (k: LegoStatus | 'tous') => (k === 'tous' ? owned.length : legos.filter((l) => l.status === k).length)
  // Un état sans aucun set n'a pas d'onglet
  const filters = ([['tous', 'Tous'], ...STATUS] as [LegoStatus | 'tous', string][]).filter(([k]) => k === 'tous' || k === filter || count(k) > 0).map(([k, t]) => [k, `${t} (${count(k)})`] as const)
  const shown = filter === 'tous' ? owned : legos.filter((l) => l.status === filter)
  const order = STATUS.map(([k]) => k)
  return (
    <>
      {legos.length > 0 && <><p className="muted">{owned.length} set{owned.length > 1 ? "s" : ""} · {owned.filter((l) => l.status === 'a-construire').length} à construire · {owned.reduce((n, l) => n + (l.pieces ?? 0), 0).toLocaleString('fr-FR')} pièces</p>
      <Tabs value={filter} onChange={setFilter} options={filters} /></>}
      <button className="add-wide" onClick={() => setEditing({ ...blank(), status: filter === 'tous' ? 'a-construire' : filter })}>+ Ajouter un set</button>
      {shown.length ? (
        <ul className="list">
          {[...shown].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.name.localeCompare(b.name)).map((l) => (
            <li key={l.id} className="card lego">
              <div className="grow">
                <strong>{l.name}</strong>
                <span className="muted">{[l.setNumber && `#${l.setNumber}`, l.theme, l.year, l.pieces && `${l.pieces} pièces`].filter(Boolean).join(' · ')}</span>
                {l.note && <p>{l.note}</p>}
                <div className="row">
                  <select value={l.status} onChange={(e) => setStatus(l.id, e.target.value as LegoStatus)} aria-label="Statut">
                    {STATUS.map(([k]) => <option key={k} value={k}>{label(k)}</option>)}
                  </select>
                  <button className="link" onClick={() => setEditing(l)}>Modifier</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>{legos.length ? 'Aucun set dans ce rayon.' : 'Ajoute ton premier set : tape son numéro ou son nom, le nombre de pièces se remplit tout seul.'}</Empty>}
    </>
  )
}
