import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppData, SportEvent } from './types'
import { today } from './dates'
import { normalizeData } from './data'
import { dataFile } from './dataFile'
import { dataStorage, KEY } from './storage'
import { undoOf } from './undo'

export const storage = dataStorage()
export const uid = () => crypto.randomUUID()

interface Store {
  data: AppData
  /** `undoLabel` (« Tâche supprimée ») propose « Annuler » pendant quelques secondes */
  update: (fn: (d: AppData) => AppData, undoLabel?: string) => void
  /** Remplace tout (import, copie automatique) ; l'état actuel est gardé comme copie du jour */
  replace: (d: AppData) => void
  sports: SportEvent[]
  sportsUpdatedAt?: string
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [first] = useState(() => storage.load())
  const [data, setData] = useState<AppData>(first.data)
  const [sports, setSports] = useState<SportEvent[]>([])
  const [sportsUpdatedAt, setUpdatedAt] = useState<string>()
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

  // Demande au téléphone de ne pas effacer les données de l'app quand la place manque
  useEffect(() => { void navigator.storage?.persist?.().catch(() => {}) }, [])

  // Matchs et courses : à l'ouverture, puis au retour sur l'app (30 min au plus entre deux lectures)
  useEffect(() => {
    let on = true
    const load = () => {
      if (document.visibilityState !== 'visible') return
      dataFile<{ updatedAt: string; events: SportEvent[] }>('sports.json').then((j) => {
        if (!on) return
        setSports(j.events)
        setUpdatedAt(j.updatedAt)
      }).catch(() => {})
    }
    load()
    document.addEventListener('visibilitychange', load)
    return () => { on = false; document.removeEventListener('visibilitychange', load) }
  }, [])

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
    <Ctx.Provider value={{ data, update, replace, sports, sportsUpdatedAt }}>
      {full && <p className="alert" role="alert">⚠️ Stockage du téléphone plein : tes derniers changements ne sont pas enregistrés. Exporte tes données (Sections › Sauvegarde) puis libère de la place.</p>}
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
  const name = `paddock-${today()}.json`
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      storage.exported()
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  storage.exported()
  return true
}

export const readImport = async (file: File): Promise<AppData> => normalizeData(JSON.parse(await file.text()))
