// Anniversaire de quelqu'un : un événement perso qui revient tous les ans (calendrier, rappel cadeau).
// À l'ajout, la fiche reste ouverte pour enchaîner plusieurs personnes.
import { useRef, useState } from 'react'
import { uid, useStore } from '../store'
import { Field, FormButtons } from '../components'
import { keyToDate, today } from '../dates'
import { birthdayEvent, birthdays, birthMask, birthText, editBirthday, parseBirth, personOf } from '../pense'
import type { UserEvent } from '../types'

const dayMonth = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

/** Jour, mois et année facultative, au pavé numérique ; la date comprise est redite en clair */
export function BirthInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const b = parseBirth(value, today())
  const digits = value.replace(/\D/g, '').length
  return (
    <label className="muted">{label}
      <input value={value} inputMode="numeric" autoComplete="off" placeholder="JJ/MM ou JJ/MM/AAAA" onChange={(e) => onChange(birthMask(e.target.value))} />
      {b ? <span>🎂 {dayMonth(b.day)}{b.born ? ` ${b.born}` : ''}</span>
        : digits === 4 || digits === 8 ? <span className="danger">Cette date n’existe pas.</span>
        : <span>{digits > 4 ? 'Année en 4 chiffres, ou efface-la.' : 'Ex. 0201 pour le 2 janvier. L’année sert à afficher l’âge.'}</span>}
    </label>
  )
}

export function BirthdayForm({ editing, who: given = '', onDone }: { editing?: UserEvent; who?: string; onDone: () => void }) {
  const { data, update } = useStore()
  const [who, setWho] = useState(editing ? personOf(editing.title) : given)
  const [text, setText] = useState(editing ? birthText(editing) : '')
  const [added, setAdded] = useState('')
  const name = useRef<HTMLInputElement>(null)
  const birth = parseBirth(text, today())
  const same = birthdays(data.events, today()).find((b) => b.id !== editing?.id && b.who.toLowerCase() === who.trim().toLowerCase())
  const save = () => {
    if (!who.trim() || !birth) return
    if (editing) {
      update((d) => ({ ...d, events: d.events.map((e) => (e.id === editing.id ? editBirthday(e, who, birth) : e)) }))
      return onDone()
    }
    const id = uid()
    update((d) => ({ ...d, events: [...d.events, birthdayEvent(id, who, birth)] }))
    if (given) return onDone()
    setAdded(`${who.trim()}, ${dayMonth(birth.day)}`)
    setWho('')
    setText('')
    name.current?.focus()
  }
  const remove = () => { update((d) => ({ ...d, events: d.events.filter((e) => e.id !== editing!.id) }), 'Anniversaire supprimé'); onDone() }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>🎂 {editing ? 'Modifier l’anniversaire' : 'Anniversaire'}</h2>
      {added && <p className="added" role="status">✓ {added}. Tu peux ajouter la personne suivante.</p>}
      <Field label="Prénom"><input ref={name} value={who} onChange={(e) => setWho(e.target.value)} placeholder="Prénom" autoFocus={!editing && !given} /></Field>
      {same && <p className="muted">Il y a déjà un anniversaire pour {same.who}, le {dayMonth(same.day)}. Ajoute une initiale si c’est quelqu’un d’autre.</p>}
      <BirthInput label="Date de naissance" value={text} onChange={setText} />
      <FormButtons off={!who.trim() || !birth} finished={!!added && !who && !text} onCancel={onDone} onDelete={editing && remove} />
    </form>
  )
}
