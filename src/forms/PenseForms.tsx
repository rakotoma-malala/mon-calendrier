// Fiches du pense-bête : chose à refaire, papier, idée cadeau, dette. Sans `editing` : ajout.
import { useState } from 'react'
import { useCollection } from '../collections'
import { uid, useStore } from '../store'
import { useBudget } from '../budget/budget'
import { Choice, Field, FormButtons, PriceInput } from '../components'
import { addDays, dayKey, keyToDate, today } from '../dates'
import { BEFORE, birthdayEvent, birthdays, CHORE_IDEAS, doneOn, EVERY, isFor, PAPER_IDEAS, parseBirth } from '../pense'
import { BirthInput } from './BirthdayForm'
import type { Chore, Debt, Gift, Paper } from '../types'

export function ChoreForm({ editing, onDone }: { editing?: Chore; onDone: () => void }) {
  const col = useCollection('chores')
  const [c, setC] = useState<Omit<Chore, 'id'>>(editing ?? { name: '', every: 30, done: [] })
  const [last, setLast] = useState('')
  const save = () => {
    const x = { ...c, name: c.name.trim(), done: last ? doneOn({ ...c, id: '' }, last) : c.done }
    if (!x.name) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  const known = EVERY.some(([d]) => d === c.every)
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>⏳ {editing ? 'Modifier' : 'À refaire de temps en temps'}</h2>
      {!editing && <div className="chips wrap">{CHORE_IDEAS.filter(([n]) => !col.items.some((x) => x.name === n)).map(([name, every]) => <button type="button" key={name} className={c.name === name ? 'on' : ''} onClick={() => setC({ ...c, name, every })}>{name}</button>)}</div>}
      <Field label="Quoi"><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="Ou autre chose (ex. 🚿 Détartrer la douche)" /></Field>
      <label className="muted">À refaire
        <select value={c.every ?? ''} onChange={(e) => setC({ ...c, every: e.target.value ? +e.target.value : undefined })}>
          <option value="">Quand je veux (juste noter la dernière fois)</option>
          {!known && c.every && <option value={c.every}>tous les {c.every} jours</option>}
          {EVERY.map(([d, l]) => <option key={d} value={d}>{l}</option>)}
        </select>
      </label>
      <label className="muted">{editing ? 'Ajouter une fois oubliée' : 'Dernière fois (à peu près)'} <input type="date" value={last} max={today()} onChange={(e) => setLast(e.target.value)} /></label>
      <FormButtons off={!c.name.trim()} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}

export function PaperForm({ editing, onDone }: { editing?: Paper; onDone: () => void }) {
  const col = useCollection('papers')
  const [p, setP] = useState<Omit<Paper, 'id'>>(editing ?? { name: '', due: dayKey(addDays(new Date(), 365)), before: 30 })
  const save = () => {
    const x = { ...p, name: p.name.trim(), note: p.note?.trim() || undefined }
    if (!x.name) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>📄 {editing ? 'Modifier' : 'Papier ou échéance'}</h2>
      {!editing && <div className="chips wrap">{PAPER_IDEAS.map(([name, before]) => <button type="button" key={name} className={p.name === name ? 'on' : ''} onClick={() => setP({ ...p, name, before })}>{name}</button>)}</div>}
      <Field label="Nom"><input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Nom (ex. Garantie du casque)" /></Field>
      <label className="muted">Date à ne pas rater <input type="date" value={p.due} onChange={(e) => e.target.value && setP({ ...p, due: e.target.value })} /></label>
      <label className="muted">Me le rappeler sur l’accueil
        <select value={p.before} onChange={(e) => setP({ ...p, before: +e.target.value })}>{BEFORE.map(([d, l]) => <option key={d} value={d}>{l}</option>)}</select>
      </label>
      <Field label="Note"><input value={p.note ?? ''} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="Note (facultatif)" /></Field>
      <FormButtons off={!p.name.trim()} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}

export function GiftForm({ editing, who = '', onDone }: { editing?: Gift; who?: string; onDone: () => void }) {
  const { data, update } = useStore()
  const col = useCollection('gifts')
  const [g, setG] = useState<Omit<Gift, 'id'>>(editing ?? { who, idea: '', addedAt: today() })
  const [born, setBorn] = useState('')
  const birth = parseBirth(born, today())
  const known = birthdays(data.events, today())
  const hit = known.find((b) => isFor(g.who, b.title))
  const people = [...new Set([...known.map((b) => b.who), ...data.gifts.map((x) => x.who)])].filter(Boolean)
  const save = () => {
    const x = { ...g, who: g.who.trim(), idea: g.idea.trim() }
    if (!x.who || !x.idea) return
    if (editing) col.save({ ...x, id: editing.id }); else col.add(x)
    if (birth && !hit) { const id = uid(); update((d) => ({ ...d, events: [...d.events, birthdayEvent(id, x.who, birth)] })) }
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>🎁 {editing ? 'Modifier' : 'Idée cadeau'}</h2>
      {!editing && people.length > 0 && <div className="chips wrap">{people.slice(0, 8).map((n) => <button type="button" key={n} className={g.who === n ? 'on' : ''} onClick={() => setG({ ...g, who: n })}>{n}</button>)}</div>}
      <Field label="Pour qui"><input value={g.who} onChange={(e) => setG({ ...g, who: e.target.value })} placeholder="Pour qui" autoFocus={!editing && !people.length} /></Field>
      <Field label="L’idée"><input value={g.idea} onChange={(e) => setG({ ...g, idea: e.target.value })} placeholder="L’idée (ex. le livre dont on a parlé)" /></Field>
      <Field label="Prix en €"><PriceInput value={g.price} onChange={(price) => setG({ ...g, price })} placeholder="Prix en € (facultatif)" /></Field>
      {g.who.trim() && (hit
        ? <p className="muted">🎂 Anniversaire le {keyToDate(hit.day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} : l’idée ressortira 2 semaines avant.</p>
        : <BirthInput label="Son anniversaire (facultatif)" value={born} onChange={setBorn} />)}
      <FormButtons off={!g.who.trim() || !g.idea.trim() || (!!born && !hit && !birth)} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}

export function DebtForm({ editing, preset, onDone }: { editing?: Debt; /** Déjà compris de la phrase de l'accueil */ preset?: Omit<Debt, 'id'>; onDone: () => void }) {
  const col = useCollection('debts')
  const { saveDebt } = useBudget()
  const [d, setD] = useState<Omit<Debt, 'id'>>(editing ?? preset ?? { who: '', amount: 0, mine: false, date: today() })
  const people = [...new Set(col.items.map((x) => x.who))]
  const save = () => {
    const x = { ...d, who: d.who.trim(), what: d.what?.trim() || undefined }
    if (!x.who || !x.amount) return
    if (editing) saveDebt({ ...x, id: editing.id }); else col.add(x)
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>🤝 {editing ? 'Modifier' : 'Qui doit quoi'}</h2>
      <Choice options={[['toMe', 'On me doit'], ['byMe', 'Je dois']]} value={d.mine ? 'byMe' : 'toMe'} onChange={(k) => setD({ ...d, mine: k === 'byMe' })} />
      <Field label="Qui"><input value={d.who} onChange={(e) => setD({ ...d, who: e.target.value })} placeholder="Qui" list="debt-people" /></Field>
      <datalist id="debt-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
      <Field label="Montant en €"><PriceInput value={d.amount} onChange={(n) => setD({ ...d, amount: n ?? 0 })} placeholder="Montant en €" /></Field>
      <Field label="Pour quoi"><input value={d.what ?? ''} onChange={(e) => setD({ ...d, what: e.target.value })} placeholder="Pour quoi (facultatif, ex. le resto)" /></Field>
      <label className="muted">Depuis le <input type="date" value={d.date} onChange={(e) => e.target.value && setD({ ...d, date: e.target.value })} /></label>
      <FormButtons off={!d.who.trim() || !d.amount} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}
