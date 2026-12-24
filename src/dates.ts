const pad = (n: number) => String(n).padStart(2, '0')

/** AAAA-MM-JJ en heure locale */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => dayKey(new Date())

export const addDays = (d: Date, n: number) => {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** Lundi de la semaine contenant d */
export const mondayOf = (d: Date) => {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7))
  return r
}

const fmtTime = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const fmtMonth = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

export const timeLabel = (iso: string) => fmtTime.format(new Date(iso))
export const dayLabel = (d: Date) => fmtDay.format(d)
export const monthLabel = (d: Date) => fmtMonth.format(d)
/** Jour d'un mois (0 = janvier ; peut dépasser 11), ramené au dernier jour si le mois est plus court (31 → 30/28…) */
export const dayInMonth = (y: number, m: number, d: number) => {
  const first = new Date(y, m, 1)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return dayKey(new Date(first.getFullYear(), first.getMonth(), Math.min(d, last)))
}
export const keyToDate = (k: string) => new Date(`${k}T00:00:00`)

/** Nombre de jours de `a` à `b` (AAAA-MM-JJ) */
export const daysBetween = (a: string, b: string) => Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86400e3)
/** « 3 jours », « 5 semaines », « 4 mois », « 2 ans » */
export function span(days: number) {
  const n = Math.abs(days)
  const [k, unit] = n < 14 ? [n, 'jour'] : n < 60 ? [Math.round(n / 7), 'semaine'] : n < 330 ? [Math.round(n / 30.4), 'mois'] : [Math.max(1, Math.round(n / 365)), 'an']
  return `${k} ${unit}${k > 1 && unit !== 'mois' ? 's' : ''}`
}
/** « aujourd’hui », « hier », « il y a 5 semaines » */
export const since = (day: string, now: string) => { const n = daysBetween(day, now); return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : `il y a ${span(n)}` }
/** « aujourd’hui », « demain », « dans 3 mois » */
export const until = (day: string, now: string) => { const n = daysBetween(now, day); return n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : n < 0 ? since(day, now) : `dans ${span(n)}` }
