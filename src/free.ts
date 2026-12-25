// ---------------------------------------------------------------------------
// « Je suis libre quand ? » : un message avec tes prochains moments libres. Ne lit que les créneaux occupés déjà
// publiés sur ton lien (`busySlots`, des heures sans aucun texte), donc rien de ton agenda ne peut y passer. Testé.
// ---------------------------------------------------------------------------
import { addDays, dayKey, daysBetween, keyToDate } from './dates'
import { daySegments, type Slot } from './share'

export type Part = 'matin' | 'aprem' | 'soir'
const HOURS: Record<Part, [number, number]> = { matin: [9, 12], aprem: [14, 18], soir: [19, 23] }
const PARTS = Object.keys(HOURS) as Part[]
export interface Free { id: string; day: string; parts: Part[] }

/** Télétravail et « maybe » ne comptent pas : on ne propose que ce qui est vraiment libre */
const isFree = (slots: Slot[], day: string, [a, b]: [number, number]) => !daySegments(slots, day).some((x) => x.a < b * 60 && x.b > a * 60)

/** Moments libres des `days` prochains jours ; un jour entièrement libre compte pour un seul */
export function freeTimes(slots: Slot[], now: Date, days = 14): Free[] {
  return Array.from({ length: days }, (_, i) => dayKey(addDays(keyToDate(dayKey(now)), i))).flatMap((day): Free[] => {
    // Il doit rester au moins 2 h
    const open = PARTS.filter((p) => isFree(slots, day, HOURS[p]) && new Date(`${day}T${HOURS[p][1]}:00`).getTime() - now.getTime() >= 2 * 3600e3)
    return open.length === PARTS.length ? [{ id: day, day, parts: open }] : open.map((p) => ({ id: `${day}-${p}`, day, parts: [p] }))
  })
}

const WORD: Record<Part, [near: string, far: string]> = { matin: ['matin', 'le matin'], aprem: ['aprèm', 'l’aprèm'], soir: ['soir', 'au soir'] }
/** « ce soir », « demain aprèm », « samedi toute la journée », et au-delà d'une semaine « mardi 13 au soir » */
export function freeLabel(f: Free, now: Date): string {
  const n = daysBetween(dayKey(now), f.day), d = keyToDate(f.day), whole = f.parts.length > 1
  const name = d.toLocaleDateString('fr-FR', { weekday: 'long' }), [near, far] = WORD[f.parts[0]]
  if (n === 0) return whole ? 'aujourd’hui' : f.parts[0] === 'aprem' ? 'cet aprèm' : `ce ${near}`
  const day = n === 1 ? 'demain' : n < 7 ? name : `${name} ${d.getDate()}`
  return `${day} ${whole ? 'toute la journée' : n < 7 ? near : far}`
}

export const FORMULAS: ((list: string) => string)[] = [
  (l) => `Je suis libre ${l}. Tu me dis ?`,
  (l) => `Après étude de mon agenda de ministre, il reste : ${l}. Premier arrivé, premier servi.`,
  (l) => `Mes prochaines fenêtres de tir : ${l}. Dis-moi laquelle, je préviens mon canapé.`,
  (l) => `Bonne nouvelle, j’ai un trou ! Au choix : ${l}.`,
  (l) => `On se voit ? Côté stand, l’arrêt est possible ${l}.`,
]
/** « a, b ou c » */
export const orList = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ' ou $1')
export const freeMessage = (picked: Free[], now: Date, formula = 0) => (picked.length ? FORMULAS[formula % FORMULAS.length](orList(picked.map((f) => freeLabel(f, now)))).replace(/ ([:;!?])/g, '\u00a0$1') : '')
