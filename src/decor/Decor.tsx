// Le décor derrière l'app : une seule image animée, plein écran, et ce qui en dépend (encres du texte, noms des quartiers, vignettes).
// Un écran dit ce qu'il veut montrer avec `useScene` ; tout le reste est ici et dans `stage.ts`.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { luminance } from '../color'
import { useMinute } from '../clock'
import { airOf, momentOf, type Phase } from '../sky'
import { useWeather } from '../useWeather'
import { flatSky, inksOf, weatherOf, type Weather } from './palette'
import { keepAll, type ObjectId } from './meshes'
import type { Scene } from './scene'
import { createStage, type CityPlace, type Stage } from './stage'

interface Decor {
  /** 3D disponible (sinon : ciel en dégradé, Garage en liste, emojis au calendrier) */
  on: boolean
  city?: CityPlace
  phase: Phase; weather: Weather
  show: (s: Scene) => void
  press: (lot?: string) => void
  thumbnail: (o: ObjectId) => Promise<string>
}
const Ctx = createContext<Decor | null>(null)
const NONE = () => Promise.reject(new Error('pas de décor'))
const dark = (ink: string) => luminance(ink) < .3

export function DecorProvider({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), scene = useRef<Scene>(undefined)
  const [on, setOn] = useState(true), [round, setRound] = useState(0), [city, setCity] = useState<CityPlace>()
  const { city: town, weather: w } = useWeather()
  useMinute()
  const { phase } = momentOf(new Date(), town), weather = weatherOf(airOf(w?.now.code)), inks = useMemo(() => inksOf(phase, weather), [phase, weather])

  // Une toile neuve à chaque fois que l'iPhone reprend la carte graphique (app longtemps en arrière-plan)
  useLayoutEffect(() => {
    const canvas = document.createElement('canvas')
    host.current!.append(canvas)
    const again = () => (document.hidden ? document.addEventListener('visibilitychange', () => setRound((n) => n + 1), { once: true }) : setTimeout(() => setRound((n) => n + 1), 300))
    const s = createStage(canvas, { onCity: setCity, onLost: again })
    stage.current = s
    setOn(!!s)
    s?.sky(phase, weather, inks)
    if (s && scene.current) s.show(scene.current)
    return () => { s?.destroy(); stage.current = null; canvas.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])
  useLayoutEffect(() => stage.current?.sky(phase, weather, inks), [phase, weather, inks, round])

  // Les encres et le ciel de secours, posés sur <html> : la barre d'état de l'iPhone et le rebond du défilement en dépendent
  useLayoutEffect(() => {
    const el = document.documentElement, top = on ? inks.top : '#ffffff', low = on ? inks.low : '#ffffff'
    const vars = { '--top': top, '--low': low, '--edge-sky': on ? inks.edge : '#0c1a2a', '--name': inks.name, '--halo': inks.halo, '--flat': flatSky(phase, weather) }
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v)
    el.dataset.top = dark(top) ? 'dark' : 'light'
    el.dataset.low = dark(low) ? 'dark' : 'light'
    el.classList.toggle('flat', !on)
    return () => { for (const k of Object.keys(vars)) el.style.removeProperty(k); delete el.dataset.top; delete el.dataset.low; el.classList.remove('flat') }
  }, [phase, weather, inks, on])
  useLayoutEffect(() => { document.documentElement.classList.add('mirage'); return () => document.documentElement.classList.remove('mirage') }, [])
  // Une fois l'écran posé, le reste du décor se range dans le téléphone : la ville et les objets s'ouvrent alors sans réseau
  useEffect(() => { if (!import.meta.env.PROD) return; const t = setTimeout(() => void keepAll().catch(() => {}), 6000); return () => clearTimeout(t) }, [])

  const value = useMemo<Decor>(() => ({
    on, city, phase, weather,
    show: (s) => { scene.current = s; stage.current?.show(s) },
    press: (lot) => stage.current?.press(lot),
    thumbnail: (o) => stage.current?.thumbnail(o) ?? NONE(),
  }), [on, city, phase, weather])
  return <Ctx.Provider value={value}><div ref={host} className="decor" aria-hidden="true" />{children}</Ctx.Provider>
}

export function useDecor() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useDecor hors de DecorProvider')
  return c
}

/** Ce que l'écran montre derrière lui. `undefined` : un autre morceau de l'écran s'en charge */
export function useScene(s: Scene | undefined) {
  const { show } = useDecor(), key = JSON.stringify(s)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (s) show(s) }, [key])
}

/** L'objet en petit (case du calendrier) ; undefined tant qu'il n'est pas prêt, ou sans 3D */
export function useThumbnail(o: ObjectId | undefined): string | undefined {
  const { thumbnail, phase, weather } = useDecor()
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    if (!o) return
    let live = true
    thumbnail(o).then((s) => live && setSrc(s), () => {})
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o, phase, weather])
  return o && src
}
