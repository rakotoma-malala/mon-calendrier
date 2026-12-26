// ---------------------------------------------------------------------------
// Les couleurs du décor : seize ciels (quatre moments, quatre temps), l'eau, la lumière de la ville, et l'encre du texte posé dessus.
// Règles pures, testées (`src/decor/decor.test.ts`) ; dessin : `engine.ts`.
// ---------------------------------------------------------------------------
import type { Air, Phase } from '../sky'

export type Vec3 = [number, number, number]
/** Ce que reçoivent les shaders : couleurs en lumière linéaire, directions, dosages de 0 à 1 */
export interface SkyState {
  /** Horizon, milieu, zénith */
  cH: Vec3; cM: Vec3; cZ: Vec3
  /** Direction et lumière du soleil (ou de la lune) */
  sunD: Vec3; sunC: Vec3
  cloudL: Vec3; cloudD: Vec3; deep: Vec3
  cover: number; stars: number; moon: number; snow: number; rain: number; nuit: number
  /** Lumière de la ville : soleil, sa couleur, ambiante, sol, exposition, fenêtres allumées */
  vSun: Vec3; vSunC: Vec3; amb: Vec3; sol: Vec3; gain: number; vNuit: number
}
/** Les quatre temps que sait dessiner le décor */
export type Weather = 'clair' | 'gris' | 'pluie' | 'neige'
export const weatherOf = (air: Air): Weather => (air === 'orage' ? 'pluie' : air)

/** « #rrggbb » → lumière linéaire */
export const linear = (hex: string): Vec3 => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3
export const norm = (v: Vec3): Vec3 => { const l = Math.hypot(...v); return v.map((x) => x / l) as Vec3 }
/** Direction d'après l'azimut et la hauteur, en degrés */
const aim = ([az, el]: readonly [number, number]): Vec3 => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)] }
const times = (hex: string, k: number) => linear(hex).map((v) => v * k) as Vec3
const blend = (a: Vec3, b: Vec3, k: number) => a.map((v, i) => v + (b[i] - v) * k) as Vec3

interface Sky { horizon: string; mid: string; zenith: string; sun: [number, number]; light: [string, number]; cloud: [string, string]; water: string }
const CLEAR: Record<Phase, Sky> = {
  aube: { horizon: '#ffd9bd', mid: '#f6bfb2', zenith: '#7ea9dc', sun: [-20, 7], light: ['#ffb37a', 1.1], cloud: ['#fff0e2', '#c9a3b0'], water: '#16324a' },
  jour: { horizon: '#c4e4f8', mid: '#6fb4ee', zenith: '#1f6fcb', sun: [-38, 40], light: ['#fff3dc', .9], cloud: ['#ffffff', '#a9c3dc'], water: '#06324f' },
  soir: { horizon: '#ffb163', mid: '#f7906c', zenith: '#3a62a8', sun: [6.5, 4.4], light: ['#ff9a4a', 1.5], cloud: ['#ffd9ae', '#a3607a'], water: '#141f3e' },
  nuit: { horizon: '#34517f', mid: '#152a56', zenith: '#050c20', sun: [5.8, 14.2], light: ['#bcd0ff', .1], cloud: ['#33456b', '#101a33'], water: '#030a18' },
}
/** Les mêmes sous les nuages : horizon, milieu, zénith, nuage clair, nuage sombre, eau */
const COVERED: Record<Phase, [string, string, string, string, string, string]> = {
  aube: ['#e3d6d2', '#bdb8c0', '#8796ab', '#e6dbd8', '#9b9aa8', '#1c2a38'],
  jour: ['#e2e8eb', '#bccad4', '#8398aa', '#eef2f4', '#96a6b4', '#13293a'],
  soir: ['#dcae96', '#a08f9b', '#51617f', '#d8b3a4', '#6c6a80', '#141c30'],
  nuit: ['#3f4f6b', '#232f48', '#0e1729', '#3b475e', '#1a2336', '#050b17'],
}
/** Lumière de la ville par ciel clair, puis couverte */
const CITY: Record<Phase, { sun: Vec3; light: [string, number]; ambient: [string, number]; ground: [string, number]; gain: number; grey: [string, number]; lamps: number }> = {
  aube: { sun: [-.75, -.55, .42], light: ['#ffb48a', 2.5], ambient: ['#b9c4ee', .85], ground: ['#d9a99a', .5], gain: 1.1, grey: ['#d8d4dc', 1], lamps: .16 },
  jour: { sun: [-.35, -.75, .9], light: ['#fff1d6', 2.5], ambient: ['#bcd9f7', 1], ground: ['#cbbfa8', .5], gain: 1.05, grey: ['#d5e0ea', 1.12], lamps: 0 },
  soir: { sun: [.25, -.95, .36], light: ['#ff9a5a', 3], ambient: ['#a993d8', .8], ground: ['#c98872', .5], gain: 1.12, grey: ['#b8aec6', .85], lamps: .42 },
  nuit: { sun: [-.5, -.6, .8], light: ['#7f9cff', .42], ambient: ['#4a62b4', .62], ground: ['#2a3360', .45], gain: 1.25, grey: ['#33426f', .48], lamps: 1 },
}
const COVER: Record<Weather, number> = { clair: .34, gris: .68, pluie: .98, neige: .96 }
const DULL: Record<Weather, number> = { clair: 0, gris: .45, pluie: 1, neige: .9 }

/** `moonAt` : place de la lune (azimut, hauteur) quand elle gênerait un texte */
export function skyState(phase: Phase, weather: Weather, moonAt?: readonly [number, number]): SkyState {
  const c = CLEAR[phase], g = COVERED[phase], v = CITY[phase], night = phase === 'nuit'
  const grey = weather === 'clair' ? 0 : weather === 'gris' ? .45 : 1, k = DULL[weather]
  const mix = (a: string, b: string) => blend(linear(a), linear(b), grey)
  return {
    cH: mix(c.horizon, g[0]), cM: mix(c.mid, g[1]), cZ: mix(c.zenith, g[2]),
    sunD: aim(night && moonAt ? moonAt : c.sun), sunC: times(c.light[0], c.light[1] * (1 - grey * .8)),
    cloudL: mix(c.cloud[0], g[3]), cloudD: mix(c.cloud[1], g[4]), deep: mix(c.water, g[5]),
    cover: night && weather === 'clair' ? .12 : COVER[weather],
    stars: night ? 1 - grey : 0, moon: night ? 1 - grey * .9 : 0, nuit: night ? 1 : 0, snow: weather === 'neige' ? 1 : 0, rain: weather === 'pluie' ? 1 : 0,
    vSun: norm(v.sun), vSunC: times(v.light[0], v.light[1] * (1 - k * .82)), amb: blend(times(...v.ambient), times(...v.grey), k), sol: times(...v.ground), gain: v.gain, vNuit: v.lamps,
  }
}

export interface Inks {
  /** Texte sur le ciel (haut de l'écran), texte sur l'eau (bas) */
  top: string; low: string
  /** Bord bas de l'écran, derrière les onglets */
  edge: string
  /** Noms des quartiers et leur contour */
  name: string; halo: string
}
const EDGE = { aube: '#1c2433', jour: '#0c2740', soir: '#1c1830', nuit: '#040814' }, EDGE_SNOW = { aube: '#ddd6d8', jour: '#dbe3e8', soir: '#cdbfc4', nuit: '#1a2338' }
/** Encres choisies pour rester lisibles sur chaque ciel (contrastes mesurés à l'écran) */
export function inksOf(phase: Phase, weather: Weather): Inks {
  const night = phase === 'nuit', snow = weather === 'neige'
  const top = night ? '#ffffff' : weather === 'clair' ? { aube: '#3a1830', jour: '#06233f', soir: '#34091c' }[phase] : phase === 'soir' ? '#050b11' : '#0f1b28'
  const [name, halo] = phase === 'aube' ? ['#3a1830', '#fff4ee'] : phase === 'jour' || (snow && !night) ? ['#06233f', '#ffffff'] : ['#ffffff', '#1c1830']
  return { top, low: snow && !night ? '#0f1b28' : '#ffffff', edge: (snow ? EDGE_SNOW : EDGE)[phase], name, halo }
}

/** Le même ciel en dégradé simple : avant la première image, et sur un téléphone sans 3D */
export function flatSky(phase: Phase, weather: Weather): string {
  const c = CLEAR[phase], g = COVERED[phase], [h, m, z, w] = weather === 'clair' ? [c.horizon, c.mid, c.zenith, c.water] : [g[0], g[1], g[2], g[5]], low = weather === 'neige' ? EDGE_SNOW[phase] : w
  return `linear-gradient(${z} -20%, ${m} 24%, ${h} 50%, color-mix(in srgb, ${h} 45%, ${low}) 51%, ${low} 78%)`
}
/** Couleur du ciel clair tout en haut de l'écran (moyenne relevée sur l'image, nuages compris) : la barre du navigateur, sur la page partagée */
export const SKY_TOP: Record<Phase, string> = { aube: '#d0b9bc', jour: '#b7c7d8', soir: '#c39790', nuit: '#3d4965' }
