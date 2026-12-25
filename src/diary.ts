// ---------------------------------------------------------------------------
// Un mot par jour : une phrase sur ta journée (`data.diary`). Elle ressort dans les souvenirs, le bilan de l'année et
// la recherche ; jamais publiée. Règles pures, testées ; écriture : `useDiary`.
// ---------------------------------------------------------------------------
import { addDays, dayKey } from './dates'
import { useStore } from './store'
import type { AppData } from './types'

export const WORD_MAX = 200

/** Jour raconté : avant 5 h du matin, c'est encore la veille */
export const diaryDay = (now: Date) => dayKey(now.getHours() < 5 ? addDays(now, -1) : now)
/** Proposé sur l'accueil de 19 h à 5 h, tant que la journée n'a pas son mot */
export const diaryTime = (diary: AppData['diary'], now: Date) => (now.getHours() >= 19 || now.getHours() < 5) && !diary[diaryDay(now)]

/** Vide = enlever le mot de ce jour */
export function setWord(d: AppData, day: string, text: string): AppData {
  const { [day]: _, ...rest } = d.diary, word = text.replace(/\s+/g, ' ').trim().slice(0, WORD_MAX)
  return { ...d, diary: word ? { ...rest, [day]: word } : rest }
}
/** Du plus récent au plus ancien ; `period` : « 2026 » ou « 2026-12 » */
export const wordsOf = (diary: AppData['diary'], period = ''): [day: string, text: string][] =>
  Object.entries(diary).filter(([d]) => d.startsWith(period)).sort((a, b) => b[0].localeCompare(a[0]))
/** Quelques mots répartis sur la période (premier, milieu, dernier…), du plus ancien au plus récent */
export function someWords(diary: AppData['diary'], period: string, n = 3) {
  const l = wordsOf(diary, period).reverse()
  return l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round((i * (l.length - 1)) / (n - 1))])
}

export function useDiary() {
  const { data, update } = useStore()
  return {
    diary: data.diary,
    save: (day: string, text: string) => update((d) => setWord(d, day, text), text.trim() ? 'C’est noté' : 'Mot supprimé'),
  }
}
