// Corriger le titre d'une fiche (série, film, livre, jeu), son type, ou la supprimer : même geste que partout, « Modifier ».
import { useState } from 'react'
import { Field, FormButtons } from '../components'

export function TitleForm({ title, type, types, label = 'Titre', onSave, onDelete, onCancel }: { title: string; type: string; types: [string, string][]; label?: string; onSave: (title: string, type: string) => void; onDelete: () => void; onCancel: () => void }) {
  const [t, setT] = useState(title)
  const [k, setK] = useState(type)
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (t.trim()) onSave(t.trim(), k) }}>
      <Field label={label}><input value={t} placeholder={label} autoFocus onChange={(e) => setT(e.target.value)} /></Field>
      <select aria-label="Type" value={k} onChange={(e) => setK(e.target.value)}>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <FormButtons off={!t.trim()} onCancel={onCancel} onDelete={onDelete} />
    </form>
  )
}
