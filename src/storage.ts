// ---------------------------------------------------------------------------
// Stockage sur le téléphone : seul endroit qui lit et écrit les données perso dans localStorage.
// - une copie automatique par jour d'utilisation (les 3 dernières), prise avant les changements du jour ;
// - données illisibles : mises de côté (jamais écrasées) et reprise sur la dernière copie ;
// - stockage plein : les vieilles copies sont sacrifiées, et l'échec est signalé au lieu de planter.
// ---------------------------------------------------------------------------
import type { AppData } from './types'
import { emptyData, normalizeData } from './data'
import { dayKey } from './dates'

export const KEY = 'mon-calendrier:v1'
export const COPY = 'mon-calendrier:copie:'
const BROKEN = 'mon-calendrier:illisible'
const LAST_EXPORT = 'mon-calendrier:dernier-export'
const SNOOZE = 'mon-calendrier:rappel'
const WEATHER = 'mon-calendrier:meteo'
const MUSIC = 'mon-calendrier:musique'
const KEEP = 3

/** Faut-il rappeler de sauvegarder ? Jamais fait, ou il y a 15 jours et plus, sauf si repoussé */
export function backupDue(lastExport: string | undefined, snoozedUntil: string | undefined, today: string) {
  if (snoozedUntil && today < snoozedUntil) return false
  return !lastExport || Date.parse(today) - Date.parse(lastExport) >= 15 * 86400e3
}

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

export function dataStorage(given?: Box, today: () => string = () => dayKey(new Date())) {
  const box = () => given ?? localStorage
  /** Copies automatiques, de la plus récente à la plus ancienne (AAAA-MM-JJ) */
  const copies = () => Array.from({ length: box().length }, (_, i) => box().key(i)).filter((k): k is string => !!k?.startsWith(COPY)).map((k) => k.slice(COPY.length)).sort().reverse()
  const readCopy = (day: string): AppData => normalizeData(JSON.parse(box().getItem(COPY + day) ?? 'null'))
  const tryPut = (k: string, v: string) => { try { box().setItem(k, v); return true } catch { return false } }
  const copy = (raw: string, day = today()) => {
    tryPut(COPY + day, raw)
    for (const old of copies().slice(KEEP)) box().removeItem(COPY + old)
  }

  return {
    copies,
    readCopy,
    /** Données au démarrage ; `recovered` = jour de la copie reprise si les données étaient illisibles ('' = aucune copie) */
    load(): { data: AppData; recovered?: string } {
      const raw = box().getItem(KEY)
      if (!raw) return { data: emptyData() }
      try {
        const data = normalizeData(JSON.parse(raw))
        if (!copies().includes(today())) copy(raw)
        return { data }
      } catch {
        tryPut(BROKEN, raw)
        for (const day of copies()) {
          try { return { data: readCopy(day), recovered: day } } catch { /* copie abîmée : la précédente */ }
        }
        return { data: emptyData(), recovered: '' }
      }
    },
    /** false = rien n'a pu être enregistré (stockage plein ou bloqué) */
    save(data: AppData): boolean {
      const raw = JSON.stringify(data)
      if (box().getItem(KEY) === raw || tryPut(KEY, raw)) return true
      box().removeItem(MUSIC) // se relit sur ListenBrainz : à sacrifier avant une copie
      if (tryPut(KEY, raw)) return true
      for (const old of copies().reverse()) {
        box().removeItem(COPY + old)
        if (tryPut(KEY, raw)) return true
      }
      return false
    },
    /** Avant un remplacement complet (import, retour à une copie) : l'état actuel devient la copie du jour */
    keepCurrent() {
      const raw = box().getItem(KEY)
      if (raw) copy(raw)
    },
    get lastExport() { return box().getItem(LAST_EXPORT) ?? undefined },
    get snoozedUntil() { return box().getItem(SNOOZE) ?? undefined },
    snooze(until: string) { tryPut(SNOOZE, until) },
    /** Dernière météo lue (affichée tout de suite à l'ouverture) */
    get weather(): unknown { try { return JSON.parse(box().getItem(WEATHER) ?? 'null') } catch { return null } },
    saveWeather(x: unknown) { tryPut(WEATHER, JSON.stringify(x)) },
    /** Totaux des écoutes déjà lues (`src/useMusic.ts`) */
    get music(): unknown { try { return JSON.parse(box().getItem(MUSIC) ?? 'null') } catch { return null } },
    saveMusic(x: unknown) { tryPut(MUSIC, JSON.stringify(x)) },
    exported() { tryPut(LAST_EXPORT, today()) },
  }
}
