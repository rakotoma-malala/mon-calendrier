// Météo de la ville choisie : relue au plus toutes les 30 min, seulement quand l'app est à l'écran.
// Partagée par l'accueil, la radio et le parfum proposé ; la dernière lecture s'affiche dès l'ouverture.
import { useEffect, useSyncExternalStore } from 'react'
import { storage, useStore } from './store'
import { readWeather, weatherAt, type Weather } from './weather'
import type { City } from './types'

interface State { key: string; at: number; w: Weather; failed?: boolean }
/** Après un échec, on attend : le service limite les demandes par adresse internet, partagée en 4G */
const HALF_HOUR = 30 * 60e3, RETRY = 10 * 60e3, TOO_OLD = 24 * 3600e3
const keyOf = (c: City) => `${c.lat.toFixed(2)},${c.lon.toFixed(2)}`

let state: State | undefined = (() => { const x = storage.weather as State | null; return x?.w?.now && x.at ? x : undefined })()
let failed = '', busy = '', tried = 0
const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())
/** Change à chaque lecture (réussie ou non) */
let version = 0

async function refresh(c: City) {
  const key = keyOf(c)
  if (document.visibilityState !== 'visible' || busy === key) return
  if (state?.key === key && Date.now() - state.at < HALF_HOUR) return
  if (failed === key && Date.now() - tried < RETRY) return
  busy = key
  tried = Date.now()
  try {
    const w = await readWeather(c)
    if (!w) throw new Error('météo illisible')
    state = { key, at: Date.now(), w }
    failed = ''
    storage.saveWeather(state)
  } catch { failed = key }
  busy = ''
  version++
  tell()
}

export function useWeather(): { city?: City; weather?: Weather; failed: boolean } {
  const { data: { city } } = useStore()
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => version)
  useEffect(() => {
    if (!city) return
    const go = () => void refresh(city)
    go()
    const t = setInterval(go, 60e3)
    document.addEventListener('visibilitychange', go)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go) }
  }, [city])
  const key = city && keyOf(city)
  return { city, weather: key && state?.key === key && Date.now() - state.at < TOO_OLD ? weatherAt(state.w, state.at, new Date()) : undefined, failed: !!key && failed === key }
}
