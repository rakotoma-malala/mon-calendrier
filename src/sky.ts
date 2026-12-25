// ---------------------------------------------------------------------------
// Le ciel de l'accueil : moment du jour (lever et coucher du soleil calculés ici, sans rien demander à personne)
// et temps qu'il fait. Règles pures, testées (chaque ciel garde un texte lisible) ; dessin : `src/pages/home/Sky.tsx`.
// ---------------------------------------------------------------------------
import { INK, mix, PAPER } from './color'
import { addDays, dayKey } from './dates'

export type Phase = 'nuit' | 'aube' | 'jour' | 'soir'
export type Air = 'clair' | 'gris' | 'pluie' | 'neige' | 'orage'

const MIN = 60e3, RAD = Math.PI / 180
/** Paris, tant qu'aucune ville n'est choisie */
const PARIS = { lat: 48.86, lon: 2.35 }

/** Lever et coucher (formule de la NOAA, à deux ou trois minutes près) ; undefined près des pôles */
export function sunTimes(day: string, { lat, lon }: { lat: number; lon: number } = PARIS): { rise: Date; set: Date } | undefined {
  const start = Date.UTC(+day.slice(0, 4), 0, 1), noon = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))
  const g = (2 * Math.PI / 365) * ((noon - start) / 86400e3)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const tilt = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const cos = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(tilt)) - Math.tan(lat * RAD) * Math.tan(tilt)
  if (Math.abs(cos) > 1) return undefined
  const half = Math.acos(cos) / RAD, at = (side: number) => new Date(noon + (720 - 4 * (lon + side * half) - eq) * MIN)
  return { rise: at(1), set: at(-1) }
}

export interface Moment { phase: Phase; /** Chemin du soleil (ou de la lune) d'un bord à l'autre, 0 à 1 */ way: number }
export function momentOf(now: Date, place?: { lat: number; lon: number }): Moment {
  const day = dayKey(now), t = now.getTime()
  const sun = (k: string) => { const s = sunTimes(k, place); return s ? [s.rise.getTime(), s.set.getTime()] : [new Date(`${k}T07:00`).getTime(), new Date(`${k}T19:00`).getTime()] }
  const [rise, set] = sun(day)
  const phase: Phase = t < rise - 40 * MIN || t > set + 35 * MIN ? 'nuit' : t < rise + 60 * MIN ? 'aube' : t < set - 70 * MIN ? 'jour' : 'soir'
  if (phase !== 'nuit') return { phase, way: Math.min(1, Math.max(0, (t - rise) / (set - rise))) }
  // La nuit va du coucher au lever suivant
  const from = t < rise ? sun(dayKey(addDays(now, -1)))[1] : set, to = t < rise ? rise : sun(dayKey(addDays(now, 1)))[0]
  return { phase, way: Math.min(1, Math.max(0, (t - from) / (to - from))) }
}

/** Code météo (WMO) → ce que montre le ciel ; sans météo, ciel dégagé */
export const airOf = (code?: number): Air => (code === undefined || code <= 2 ? 'clair' : code <= 48 ? 'gris' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'neige' : code >= 95 ? 'orage' : 'pluie')

/** Du haut vers le bas ; le texte est entre les deux premières couleurs */
export type Stops = [string, string, string]
export const SKIES: Record<Phase, Record<Air, Stops>> = {
  aube: { clair: ['#f7b3c6', '#ffd0b3', '#fff0d8'], gris: ['#cfc3cf', '#e2d6d8', '#efe9e8'], pluie: ['#a9a7ba', '#c9c3cd', '#dedbe0'], neige: ['#d9d3e2', '#ece6ee', '#f7f4f8'], orage: ['#4a4560', '#655c79', '#9a90a5'] },
  jour: { clair: ['#74bbfb', '#b4dbfd', '#e6f4ff'], gris: ['#b4c2d1', '#cfd9e3', '#e6ebf1'], pluie: ['#8a9db1', '#b0bfcd', '#d3dce4'], neige: ['#c3d3e6', '#dde7f2', '#f1f5fa'], orage: ['#39415a', '#566079', '#8993a8'] },
  soir: { clair: ['#46296b', '#a93a6b', '#ff9d5c'], gris: ['#4d4260', '#755a6e', '#c9a79b'], pluie: ['#3f3f59', '#5a5772', '#8f8799'], neige: ['#4f4b6e', '#665f83', '#a79fb8'], orage: ['#2a2740', '#4a4060', '#7c6880'] },
  nuit: { clair: ['#070b22', '#161f4d', '#323c7a'], gris: ['#12172a', '#232b42', '#3a435c'], pluie: ['#0d1424', '#1c273b', '#334155'], neige: ['#18203a', '#2c3757', '#4d5a7c'], orage: ['#0a0c18', '#1b1d33', '#3a355c'] },
}
export interface Look { stops: Stops; ink: string; /** Fond des bulles posées sur le ciel */ glass: string }
export const GLASS = { dark: ['#080c1e', 0.54], light: ['#ffffff', 0.62] } as const
const glass = ([c, a]: readonly [string, number]) => `color-mix(in srgb, ${c} ${a * 100}%, transparent)`
/** Le texte est en encre sur un ciel clair, en blanc sinon. En mode sombre, un ciel clair s'assombrit au lieu d'éblouir */
export function lookOf(phase: Phase, air: Air, dark = false): Look {
  const stops = SKIES[phase][air], pale = (phase === 'aube' || phase === 'jour') && air !== 'orage'
  if (!pale) return { stops, ink: PAPER, glass: glass(GLASS.dark) }
  return dark ? { stops: stops.map((c) => mix(c, '#0b0f1f', 0.64)) as Stops, ink: PAPER, glass: glass(GLASS.dark) } : { stops, ink: INK, glass: glass(GLASS.light) }
}

/** Phase de la lune : 0 = nouvelle, 0,5 = pleine */
export const moonPhase = (d: Date) => { const p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400e3 / 29.530588) % 1; return p < 0 ? p + 1 : p }
/** Partie éclairée de la lune, rayon `r` autour de (0, 0) */
export function moonPath(phase: number, r: number) {
  const grow = phase <= 0.5, p = grow ? phase : 1 - phase, rx = Math.abs(Math.cos(2 * Math.PI * p)) * r, s = grow ? 1 : 0
  return `M0 ${-r}A${r} ${r} 0 0 ${s} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${p < 0.25 ? 1 - s : s} 0 ${-r}Z`
}

/** Le ciel d'un moment : phase, météo, couleurs claires et sombres, nombre de nuages (fond de la story du jour) */
export function skyOf(now: Date, place?: { lat: number; lon: number }, code?: number) {
  const m = momentOf(now, place), air = airOf(code), light = lookOf(m.phase, air), dark = lookOf(m.phase, air, true)
  const vars = Object.fromEntries((['l', 'd'] as const).flatMap((k) => { const v = k === 'l' ? light : dark; return [...v.stops.map((c, i) => [`--s${i}-${k}`, c]), [`--ink-${k}`, v.ink], [`--glass-${k}`, v.glass]] }))
  return { ...m, air, vars, clouds: air === 'clair' ? (code ? 1 : 0) : air === 'neige' ? 2 : 3 }
}
