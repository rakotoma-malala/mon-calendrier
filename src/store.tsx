import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AppData, SportEvent } from './types'
import { normalizeWork } from './work'

const KEY = 'mon-calendrier:v1'
const empty: AppData = { version: 1, events: [], tasks: [], medias: [], games: [], genshin: { checks: {} }, perfumes: [], perfumeLog: {}, legos: [], transactions: [], recurrings: [], work: normalizeWork(undefined) }

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty
    const d: AppData = { ...empty, ...JSON.parse(raw) }
    d.work = normalizeWork(d.work)
    // Les photos de parfum ont été retirées : on libère la place qu'elles prenaient.
    d.perfumes = d.perfumes.map(({ photo: _p, ...x }: AppData['perfumes'][number] & { photo?: string }) => x)
    return d
  } catch {
    return empty
  }
}

export const uid = () => crypto.randomUUID()

interface Store {
  data: AppData
  update: (fn: (d: AppData) => AppData) => void
  sports: SportEvent[]
  sportsUpdatedAt?: string
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(load)
  const [sports, setSports] = useState<SportEvent[]>([])
  const [sportsUpdatedAt, setUpdatedAt] = useState<string>()

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(data))
  }, [data])

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/sports.json`)
      .then((r) => r.json())
      .then((j: { updatedAt: string; events: SportEvent[] }) => {
        setSports(j.events)
        setUpdatedAt(j.updatedAt)
      })
      .catch(() => {})
  }, [])

  return <Ctx.Provider value={{ data, update: setData, sports, sportsUpdatedAt }}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore hors StoreProvider')
  return s
}

/** Export : télécharge un fichier JSON (à ranger dans iCloud Drive) */
export function exportData(data: AppData) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `mon-calendrier-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export async function readImport(file: File): Promise<AppData> {
  const j = JSON.parse(await file.text())
  if (j?.version !== 1 || !Array.isArray(j.events)) throw new Error('Fichier invalide')
  return { ...empty, ...j }
}
