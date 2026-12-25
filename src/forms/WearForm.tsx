import { useRef, useState } from 'react'
import { useStore, uid } from '../store'
import { useCollection } from '../collections'
import { Choice, Field, FormButtons, PriceInput, Stepper } from '../components'
import { Swatch } from './Swatch'
import { today } from '../dates'
import { allKnit, countOf, expandWears, groupWears, isKnit, wearName, wearParts } from '../wardrobe'
import type { Wear, WearKind } from '../types'

export const WEAR_KINDS: [WearKind, string][] = [['sneakers', '👟 Sneakers'], ['veste', '🧥 Vestes'], ['pull', '🧶 Pulls et cardigans'], ['haut', '👕 Hauts'], ['bas', '👖 Bas'], ['accessoire', '🧢 Accessoires']]

/**
 * Pièce : ajout, modification (`editing`), ou ajout déjà rempli avec les infos d'une autre (`copy`, la couleur
 * reste à dire). À l'ajout, des virgules dans le nom ou la couleur font plusieurs fiches.
 */
export function WearForm({ editing, copy, onDone }: { editing?: Wear; copy?: Wear; onDone: () => void }) {
  const { data, update } = useStore()
  const col = useCollection('wears')
  const from = editing ?? copy
  const [w, setW] = useState(() => ({ kind: from?.kind ?? ('sneakers' as WearKind), before: undefined as WearKind | undefined, brand: from?.brand ?? '', price: from?.price, count: editing ? countOf(editing) : 1, ...(from ? wearParts(from) : { name: '', color: '' }), ...(copy ? { color: '' } : {}) }))
  const [added, setAdded] = useState<{ text: string; name: string }>()
  const color = useRef<HTMLInputElement>(null)
  const set = (p: Partial<typeof w>) => setW((x) => ({ ...x, ...p }))
  /** Un nom de pull ou de cardigan choisit sa catégorie ; si le nom change encore, on revient à celle d'avant */
  const rename = (name: string) => {
    const now = allKnit(name), was = allKnit(w.name)
    set({ name, ...(now && !was && w.kind !== 'pull' ? { kind: 'pull', before: w.kind } : was && !now && w.before ? { kind: w.before, before: undefined } : {}) })
  }
  const rest = { brand: w.brand.trim() || undefined, price: w.price }
  const same = groupWears(data.wears.filter((x) => x.kind === w.kind && x.id !== editing?.id))
  /** Déjà dans la collection : même vêtement, même couleur */
  const owned = (p: { name: string; color: string }) => groupWears([{ ...p, id: '', kind: w.kind, addedAt: '' }]).some((g) => same.find((x) => x.key === g.key)?.items.some((i) => i.color.toLowerCase() === p.color.toLowerCase()))
  const pieces = editing ? [{ name: w.name.trim(), color: w.color.trim(), count: w.count }] : expandWears(w.name, w.color, w.count)
  const twins = pieces.filter(owned)
  /** « Hoodie, Pull noir » : le pull va quand même avec les pulls. */
  const mixed = pieces.some((p) => !isKnit(p.name))
  const sorted = (name: string) => { const kind = mixed && isKnit(name) ? 'pull' : w.kind; return { kind, kindFixed: isKnit(name) && kind !== 'pull' ? true as const : undefined } }
  const colors = same.find((g) => g.key === (pieces[0] && groupWears([{ ...pieces[0], id: '', kind: w.kind, addedAt: '' }])[0].key))?.items.map((i) => i.color).filter(Boolean) ?? []
  /** Rien de nouveau depuis l'ajout en chaîne : « Terminé » au lieu d'ajouter une pièce sans couleur */
  const finished = !!added && added.name === w.name && !w.color.trim()
  const off = !w.name.trim() || !pieces.length

  /** `more` : la fiche reste ouverte avec les mêmes infos, pour la couleur suivante */
  const save = (more = false) => {
    if (off) return
    const clean = (n?: number) => (n && n > 1 ? n : undefined)
    if (editing) col.save({ ...editing, ...rest, ...sorted(w.name), name: w.name.trim(), color: w.color.trim(), count: clean(w.count) })
    else update((d) => ({ ...d, wears: [...d.wears, ...pieces.map((p) => ({ id: uid(), ...rest, ...sorted(p.name), ...p, count: clean(p.count), addedAt: today() }))] }))
    if (!more) return onDone()
    setAdded({ text: pieces.map(wearName).join(', '), name: w.name })
    set({ color: '', count: 1 })
    color.current?.focus()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>👟 {editing ? 'Modifier' : copy ? `Copie : ${wearParts(copy).name}` : 'Ajouter une pièce'}</h2>
      {added && <p className="added" role="status">✓ {added.text}. Écris la couleur suivante, ou change le vêtement.</p>}
      <Choice options={WEAR_KINDS} value={w.kind} onChange={(kind) => set({ kind, before: undefined })} />
      <label className="muted">Vêtement
        <input value={w.name} onChange={(e) => rename(e.target.value)} placeholder={editing ? 'Ex. Hoodie' : 'Ex. Hoodie, ou plusieurs : Samba, Dunk Low'} autoFocus={!from} />
      </label>
      <label className="muted">Couleur
        <input ref={color} value={w.color} onChange={(e) => set({ color: e.target.value })} placeholder={editing ? 'Ex. gris' : 'Ex. gris, ou plusieurs : gris, noir, bleu'} autoFocus={!!copy} autoCapitalize="none" />
        {!editing && colors.length > 0 && <span className="wear-known">Déjà : {colors.map((c) => <span key={c}><Swatch color={c} />{c}</span>)}</span>}
      </label>
      <div className="stepper-line"><span>Exemplaires{pieces.length > 1 && <small className="muted"> de chaque</small>}</span><Stepper label="Exemplaires" value={w.count} min={1} onChange={(count) => set({ count })} /></div>
      <Field label="Marque"><input value={w.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Marque (facultatif)" /></Field>
      <Field label="Prix payé en €"><PriceInput value={w.price} onChange={(price) => set({ price })} placeholder={w.count > 1 ? 'Prix payé pour un seul, en €' : 'Prix payé en € (pour le prix par porté)'} /></Field>
      {pieces.length > 1 && <p className="muted">{pieces.length} pièces : {pieces.map((p) => `${wearName(p)}${p.count ? ` ×${p.count}` : ''}`).join(', ')}</p>}
      {twins.length > 0 && !finished && <p className="muted">Tu as déjà {twins.map(wearName).join(', ')}. Si c’est la même pièce en plus, change plutôt son nombre d’exemplaires.</p>}
      <FormButtons off={off} finished={finished} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
      {!editing && <button type="button" disabled={off || finished} onClick={() => save(true)}>Ajouter, puis une autre couleur</button>}
    </form>
  )
}
