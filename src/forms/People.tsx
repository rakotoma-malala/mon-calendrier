// « Partagée avec » : prénoms déjà connus en pastilles, et un nouveau au clavier.
import { useState } from 'react'
import { useStore } from '../store'
import { today } from '../dates'
import { knownPeople } from '../pense'

export function People({ value, onChange }: { value: string[]; onChange: (l: string[]) => void }) {
  const { data } = useStore()
  const [text, setText] = useState('')
  const has = (n: string) => value.some((x) => x.toLowerCase() === n.toLowerCase())
  // Ordre fixe : la pastille touchée ne change pas de place sous le doigt
  const known = knownPeople(data, today()).slice(0, 8), names = [...known, ...value.filter((n) => !known.some((x) => x.toLowerCase() === n.toLowerCase()))]
  const add = () => { const l = text.split(/[,;]+/).map((x) => x.trim()).filter((x) => x && !has(x)); if (l.length) onChange([...value, ...l]); setText('') }
  return (
    <>
      {names.length > 0 && <div className="chips wrap">{names.map((n) => <button type="button" key={n} className={has(n) ? 'on' : ''} aria-pressed={has(n)} onClick={() => onChange(has(n) ? value.filter((x) => x !== n) : [...value, n])}>{n}</button>)}</div>}
      <div className="row">
        <input value={text} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} aria-label="Ajouter un prénom" placeholder="Un autre prénom" enterKeyHint="done" />
        <button type="button" disabled={!text.trim()} onClick={add}>Ajouter</button>
      </div>
    </>
  )
}
