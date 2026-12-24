// ---------------------------------------------------------------------------
// Météo : Open-Meteo (gratuit, sans clé), lue directement par le téléphone. Seule la ville choisie est
// envoyée : son nom pour la trouver, puis ses coordonnées. Lecture tolérante, règles testées.
// ---------------------------------------------------------------------------
import { dayKey } from './dates'
import type { City } from './types'
import type { Season } from './perfumes/log'

export interface WeatherDay { day: string; code: number; min: number; max: number; rain: number }
export interface WeatherHour { at: string; code: number; temp: number; rain: number }
export interface Weather { now: { temp: number; feels?: number; code: number; night: boolean }; hours: WeatherHour[]; days: WeatherDay[] }

/** Codes météo internationaux (WMO) */
const CODES: [max: number, day: string, night: string, label: string][] = [
  [0, '☀️', '🌙', 'Ciel dégagé'], [2, '🌤️', '🌙', 'Belles éclaircies'], [3, '☁️', '☁️', 'Couvert'], [48, '🌫️', '🌫️', 'Brouillard'], [57, '🌦️', '🌧️', 'Bruine'],
  [67, '🌧️', '🌧️', 'Pluie'], [77, '❄️', '❄️', 'Neige'], [82, '🌦️', '🌧️', 'Averses'], [86, '🌨️', '🌨️', 'Averses de neige'], [99, '⛈️', '⛈️', 'Orage'],
]
export function sky(code: number, night = false) {
  const c = CODES.find(([max]) => code <= max) ?? CODES[2]
  return { icon: c[night ? 2 : 1], label: c[3] }
}
const wet = (code: number) => code >= 51

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

export function parseWeather(j: any): Weather | null {
  const temp = num(j?.current?.temperature_2m), code = num(j?.current?.weather_code)
  if (temp === undefined || code === undefined) return null
  const days = (j.daily?.time ?? []).map((day: string, i: number) => ({ day, code: num(j.daily.weather_code?.[i]) ?? 3, min: num(j.daily.temperature_2m_min?.[i]), max: num(j.daily.temperature_2m_max?.[i]), rain: num(j.daily.precipitation_probability_max?.[i]) ?? 0 }))
    .filter((d: WeatherDay) => d.min !== undefined && d.max !== undefined)
  const hours = (j.hourly?.time ?? []).map((at: string, i: number) => ({ at, code: num(j.hourly.weather_code?.[i]) ?? 3, temp: num(j.hourly.temperature_2m?.[i]), rain: num(j.hourly.precipitation_probability?.[i]) ?? 0 }))
    .filter((h: WeatherHour) => h.temp !== undefined)
  return { now: { temp, feels: num(j.current.apparent_temperature), code, night: j.current.is_day === 0 }, hours, days }
}

/** Lecture un peu ancienne (hors ligne, service saturé) : la température de l'heure vient de la prévision déjà reçue */
export function weatherAt(w: Weather, readAt: number, now: Date): Weather | undefined {
  if (now.getTime() - readAt < 3600e3) return w
  const h = w.hours.find((x) => x.at.startsWith(`${dayKey(now)}T${pad(now.getHours())}`))
  return h && { ...w, now: { temp: h.temp, code: h.code, night: now.getHours() < 7 || now.getHours() >= 21 } }
}

const pad = (n: number) => String(n).padStart(2, '0')
const snowy = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86
/** Prochaine pluie (ou neige) probable d'ici la fin de la journée : heure (0–23) */
export function rainToday(w: Weather, day: string, hour: number): { at: number; snow: boolean } | undefined {
  if (wet(w.now.code)) return undefined // il pleut déjà : l'icône le dit
  const h = w.hours.find((x) => x.at.startsWith(day) && x.at.slice(11, 13) > pad(hour) && x.rain >= 50 && wet(x.code))
  return h && { at: Number(h.at.slice(11, 13)), snow: snowy(h.code) }
}

/** Saisons de parfum qui vont avec la température la plus haute du jour */
export const seasonsFor = (max: number): Season[] => (max <= 10 ? ['Hiver'] : max <= 16 ? ['Automne', 'Hiver'] : max <= 22 ? ['Printemps', 'Automne'] : ['Été'])

async function get(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
export interface CityFound extends City { detail: string }
export const parseCities = (j: any): CityFound[] => (j?.results ?? [])
  .filter((c: any) => typeof c.name === 'string' && num(c.latitude) !== undefined && num(c.longitude) !== undefined)
  .map((c: any) => ({ name: c.name, lat: c.latitude, lon: c.longitude, detail: [c.admin2 !== c.name && c.admin2, c.admin1 !== c.name && c.admin1, c.country].filter(Boolean).join(', ') }))

export const findCities = async (name: string) =>
  parseCities(await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=6&language=fr&format=json`))

/** `days` : 16 au plus (départ en voyage) */
export const readWeather = async (c: City, days = 6) => parseWeather(await get(
  `https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(2)}&longitude=${c.lon.toFixed(2)}&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=${days}`))
