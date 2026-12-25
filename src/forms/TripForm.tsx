// Voyage : dates et temps prévu → la valise à cocher. `editing` : dates changées ; `again` : refaire un ancien voyage.
import { useState } from 'react'
import { uid, useStore } from '../store'
import { useCollection } from '../collections'
import { Choice, Field, FormButtons } from '../components'
import { addDays, dayKey, keyToDate, today } from '../dates'
import { seasonOf } from '../perfumes/log'
import { readWeather } from '../weather'
import { CLIMATES, newItems, refit, reuse, tripClimate, tripDays } from '../trips'
import { CityPicker } from './WeatherSheet'
import type { City, Climate, Trip } from '../types'

const usual = (day: string): Climate => ({ Hiver: 'froid', Printemps: 'doux', Été: 'chaud', Automne: 'doux' } as const)[seasonOf(day)]

export function TripForm({ editing, again, onDone }: { editing?: Trip; again?: Trip; onDone: (id?: string) => void }) {
  const { data } = useStore()
  const col = useCollection('trips')
  const [t, setT] = useState<Omit<Trip, 'id' | 'items'>>(() => {
    if (editing) return editing
    const from = today()
    return { name: again?.name ?? '', from, to: dayKey(addDays(keyToDate(from), again ? tripDays(again) - 1 : 2)), climate: again?.climate ?? usual(from), rain: again?.rain }
  })
  const [picking, setPicking] = useState(false)
  const [sky, setSky] = useState('')
  const set = (p: Partial<typeof t>) => setT((x) => ({ ...x, ...p }))
  /** Départ déplacé : la durée reste */
  const moveFrom = (from: string) => set({ from, to: dayKey(addDays(keyToDate(from), tripDays(t) - 1)), ...(editing || again ? {} : { climate: usual(from) }) })
  // Déplacements de plusieurs jours déjà dans l'agenda (une soirée qui finit après minuit n'en est pas un)
  const ideas = data.events.filter((e) => !e.repeat && e.end && Date.parse(e.end) - Date.parse(e.start) > 24 * 3600e3 && dayKey(new Date(e.start)) >= today()).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 4)
  const look = async (c: City) => {
    setPicking(false)
    setSky(`Lecture de la météo à ${c.name}…`)
    if (!t.name.trim()) set({ name: c.name })
    try {
      const w = await readWeather(c, 16), x = w && tripClimate(w, t)
      if (x) set({ climate: x.climate, rain: x.rain })
      setSky(x ? `${c.name} : ${x.max}° en moyenne l’après-midi${x.rain ? ', avec de la pluie' : ''}${x.days < tripDays(t) ? ` (les ${x.days} premiers jours)` : ''}.` : `Trop tôt pour ${c.name} : la météo n’est connue que 2 semaines à l’avance.`)
    } catch { setSky('Pas de réponse du service météo. Choisis toi-même le temps.') }
  }
  const save = () => {
    if (!t.name.trim()) return
    const x = { ...t, name: t.name.trim(), rain: t.rain || undefined }
    if (editing) { col.save({ ...editing, ...x, items: refit({ ...editing, ...x }, editing, uid) }); return onDone(editing.id) }
    const id = uid()
    col.save({ ...x, id, items: again ? reuse({ ...again, ...x }, tripDays(x), uid) : newItems(x, uid) })
    onDone(id)
  }
  if (picking) return <><h2>🌦️ Quelle ville ?</h2><CityPicker onPick={(c) => void look(c)} /><button type="button" onClick={() => setPicking(false)}>Retour</button></>
  const days = tripDays(t)
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), save())}>
      <h2>🧳 {editing ? 'Modifier le voyage' : again ? `Refaire : ${again.name}` : 'Nouveau voyage'}</h2>
      {!editing && !again && ideas.length > 0 && <div className="chips wrap">{ideas.map((e) => <button type="button" key={e.id} className={t.name === e.title ? 'on' : ''} onClick={() => { const from = dayKey(new Date(e.start)); set({ name: e.title, from, to: dayKey(new Date(e.end!)), climate: usual(from) }) }}>{e.title}</button>)}</div>}
      <Field label="Où tu vas"><input value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder="Où tu vas (ex. Lisbonne)" autoFocus={!editing && !again && !ideas.length} /></Field>
      <div className="duo-fields">
        <label className="muted">Départ <input type="date" value={t.from} onChange={(e) => e.target.value && moveFrom(e.target.value)} /></label>
        <label className="muted">Retour <input type="date" value={t.to} min={t.from} onChange={(e) => e.target.value && set({ to: e.target.value < t.from ? t.from : e.target.value })} /></label>
      </div>
      <span className="muted">{days} jour{days > 1 ? 's' : ''}. Il fera plutôt :</span>
      <Choice options={CLIMATES} value={t.climate} onChange={(climate) => set({ climate })} />
      <label className="check"><input type="checkbox" checked={!!t.rain} onChange={(e) => set({ rain: e.target.checked })} /> 🌧️ Pluie possible</label>
      {sky ? <p className="muted" role="status">{sky}</p> : <button type="button" onClick={() => setPicking(true)}>🌦️ Regarder la météo sur place</button>}
      <FormButtons off={!t.name.trim()} onCancel={() => onDone()} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
    </form>
  )
}
