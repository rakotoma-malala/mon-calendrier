// Météo : choisir sa ville, puis les prochaines heures et les prochains jours.
import { useState } from 'react'
import { useStore } from '../store'
import { useWeather } from '../useWeather'
import { useMinute } from '../clock'
import { dayKey, keyToDate, today } from '../dates'
import { findCities, sky, type CityFound } from '../weather'
import type { City } from '../types'

const deg = (n: number) => `${Math.round(n)}°`

/** Chercher une ville et la choisir (contient un formulaire : jamais à l'intérieur d'un autre) */
export function CityPicker({ onPick }: { onPick: (c: City) => void }) {
  const [name, setName] = useState('')
  const [found, setFound] = useState<CityFound[]>()
  const [state, setState] = useState<'' | 'busy' | 'error'>('')
  const search = async () => {
    if (name.trim().length < 2) return
    setState('busy')
    try { setFound(await findCities(name)); setState('') } catch { setState('error') }
  }
  return (
    <>
      <form className="row" onSubmit={(e) => (e.preventDefault(), void search())}>
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Ville" placeholder="Ta ville" enterKeyHint="search" autoFocus />
        <button disabled={name.trim().length < 2 || state === 'busy'}>{state === 'busy' ? '…' : 'Chercher'}</button>
      </form>
      {state === 'error' && <p className="danger">Pas de réponse du service météo. Réessaie dans un instant.</p>}
      {found && (found.length ? (
        <ul className="suggest">{found.map((c) => <li key={`${c.lat},${c.lon}`}><button type="button" onClick={() => onPick({ name: c.name, lat: c.lat, lon: c.lon })}><b>{c.name}</b> <span className="muted">{c.detail}</span></button></li>)}</ul>
      ) : <p className="muted">Aucune ville trouvée. Vérifie l’orthographe.</p>)}
      <p className="muted">Seule la ville est envoyée au service météo Open-Meteo. Ta position GPS n’est jamais demandée.</p>
    </>
  )
}

export function WeatherSheet() {
  const { update } = useStore()
  const { city, weather: w, failed } = useWeather()
  useMinute()
  const [changing, setChanging] = useState(false)
  if (!city || changing) return <><h2>⛅ Météo</h2><CityPicker onPick={(c) => { update((d) => ({ ...d, city: c })); setChanging(false) }} /></>
  const now = new Date(), hour = `${dayKey(now)}T${String(now.getHours()).padStart(2, '0')}`
  const days = w?.days.filter((d) => d.day >= today()) ?? []
  const night = (at: string) => { const h = +at.slice(11, 13); return h < 7 || h >= 21 }
  return (
    <>
      <h2>{city.name}</h2>
      {w ? <>
        <p className="weather-now"><span aria-hidden="true">{sky(w.now.code, w.now.night).icon}</span><b>{deg(w.now.temp)}</b><span>{sky(w.now.code).label}{w.now.feels !== undefined && <small>Ressenti {deg(w.now.feels)}</small>}</span></p>
        <ul className="weather-hours">{w.hours.filter((h) => h.at.slice(0, 13) > hour).slice(0, 14).map((h) => <li key={h.at}><small>{+h.at.slice(11, 13)} h</small><span role="img" aria-label={sky(h.code).label}>{sky(h.code, night(h.at)).icon}</span><b>{deg(h.temp)}</b><small className="wet">{h.rain >= 20 ? `${h.rain} %` : '\u00a0'}</small></li>)}</ul>
        <ul className="tasks">{days.map((d) => <li key={d.day}><span className="grow">{d.day === today() ? 'Aujourd’hui' : keyToDate(d.day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}</span>{d.rain >= 20 && <small className="wet">{d.rain} %</small>}<span role="img" aria-label={sky(d.code).label}>{sky(d.code).icon}</span><span className="weather-range"><span className="muted">{deg(d.min)}</span> <b>{deg(d.max)}</b></span></li>)}</ul>
      </> : <p className="empty">{failed ? 'Pas de réponse du service météo. Nouvel essai dans 10 minutes.' : 'Lecture de la météo…'}</p>}
      <div className="row">
        <button type="button" className="grow" onClick={() => setChanging(true)}>Changer de ville</button>
        <button type="button" onClick={() => update((d) => ({ ...d, city: undefined }))}>Retirer</button>
      </div>
      <p className="muted">Météo : <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a></p>
    </>
  )
}
