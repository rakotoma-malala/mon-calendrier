import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppData, SportEvent } from './types'
import type { Show } from './episodes'
import { today } from './dates'
import { normalizeData } from './data'
import { useHour, useReturn } from './clock'
import { dataFile } from './dataFile'
import { dataStorage, KEY } from './storage'
import { undoOf } from './undo'
import { sendFile } from './sendLink'
import { veil } from './spoil'

export const storage = dataStorage()
export const uid = () => crypto.randomUUID()

interface Store {
  data: AppData
  /** `undoLabel` (« Tâche supprimée ») propose « Annuler » pendant quelques secondes */
  update: (fn: (d: AppData) => AppData, undoLabel?: string) => void
  /** Remplace tout (import, copie automatique) ; l'état actuel est gardé comme copie du jour */
  replace: (d: AppData) => void
  /** Matchs, courses et sorties ciné, sans les résultats à cacher (mode sans spoil, `src/spoil.ts`) */
  sports: SportEvent[]
  /** Avec tous les résultats : pour le défi envoyé aux potes, jamais pour l'écran */
  rawSports: SportEvent[]
  sportsUpdatedAt?: string
  /** Calendrier jamais lu, et dernière lecture ratée : à dire à l'écran (`SportsDown`) */
  sportsDown: boolean
  readSports: () => Promise<void>
  /** Programme des séries (vide sans série dans la liste) */
  shows: Show[]
}

const NO_SHOWS: Show[] = []
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [first] = useState(() => storage.load())
  const [data, setData] = useState<AppData>(first.data)
  const [rawSports, setSports] = useState<SportEvent[]>([])
  const [sportsUpdatedAt, setUpdatedAt] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [shows, setShows] = useState<Show[]>(NO_SHOWS)
  const [full, setFull] = useState(false)
  const [recovered, setRecovered] = useState(first.recovered)
  const [undo, setUndo] = useState<{ label: string; run: (d: AppData) => AppData }>()
  const latest = useRef(data)

  useEffect(() => {
    latest.current = data
    setFull(!storage.save(data))
  }, [data])

  // Paddock ouvert dans un autre onglet : on suit ses changements au lieu de les écraser
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return
      try { setData(normalizeData(JSON.parse(e.newValue))) } catch { /* illisible : on garde l'état actuel */ }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Relu chaque heure : un match commencé devient secret, un résultat vieux de 7 jours se montre
  const hour = useHour()
  const sports = useMemo(() => veil(rawSports, data.spoil, new Date()), [rawSports, data.spoil, hour]) // eslint-disable-line react-hooks/exhaustive-deps

  // Demande au téléphone de ne pas effacer les données de l'app quand la place manque
  useEffect(() => { void navigator.storage?.persist?.().catch(() => {}) }, [])

  // Matchs et courses : à l'ouverture, puis au retour sur l'app (30 min au plus entre deux lectures)
  const readSports = useCallback(() =>
    dataFile<{ updatedAt: string; events: SportEvent[] }>('sports.json').then((j) => { setSports(j.events); setUpdatedAt(j.updatedAt); setFailed(false) }).catch(() => setFailed(true)), [])
  useEffect(() => { void readSports() }, [readSports])
  // Le programme des séries : seulement si la liste en contient une
  const series = data.medias.some((m) => m.kind === 'serie')
  const readShows = useCallback(() => { if (series) dataFile<Show[]>('episodes.json').then(setShows).catch(() => {}) }, [series])
  useEffect(readShows, [readShows])
  useReturn(() => { void readSports(); readShows() })

  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(undefined), 6000)
    return () => clearTimeout(t)
  }, [undo])

  const update = useCallback<Store['update']>((fn, undoLabel) => {
    if (undoLabel) {
      const before = latest.current
      setUndo({ label: undoLabel, run: undoOf(before, fn(before)) })
    }
    setData(fn)
  }, [])
  const replace = useCallback((d: AppData) => { storage.keepCurrent(); setData(d) }, [])

  return (
    <Ctx.Provider value={{ data, update, replace, sports, rawSports, sportsUpdatedAt, sportsDown: failed && !sportsUpdatedAt, readSports, shows: series ? shows : NO_SHOWS }}>
      {full && <p className="alert" role="alert">⚠️ Stockage du téléphone plein : tes derniers changements ne sont pas enregistrés. Exporte tes données (Garage › Sauvegarde) puis libère de la place.</p>}
      {recovered !== undefined && (
        <p className="alert" role="alert">⚠️ Tes données étaient illisibles. {recovered ? `Paddock a repris la copie automatique du ${recovered.split('-').reverse().join('/')}.` : 'Aucune copie automatique : importe ta dernière sauvegarde.'} <button className="link" onClick={() => setRecovered(undefined)}>OK</button></p>
      )}
      {children}
      <div className="snack-zone" role="status">
        {undo && (
          <div className="snack">
            <span>{undo.label}</span>
            <button onClick={() => { setData(undo.run); setUndo(undefined) }}>Annuler</button>
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore hors StoreProvider')
  return s
}

/** Export : feuille de partage de l'iPhone (« Enregistrer dans Fichiers »), sinon téléchargement. false = annulé. */
export async function exportData(data: AppData): Promise<boolean> {
  const sent = await sendFile(new File([JSON.stringify(data, null, 2)], `paddock-${today()}.json`, { type: 'application/json' }))
  if (sent) storage.exported()
  return !!sent
}

export const readImport = async (file: File): Promise<AppData> => normalizeData(JSON.parse(await file.text()))
