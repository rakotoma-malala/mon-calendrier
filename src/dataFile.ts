// Fichiers publiés avec l'app (public/data/*.json) : lecture partagée entre les écrans.
// Gardée 30 min en mémoire ; un échec n'est jamais gardé, l'écran suivant réessaie.
import { useEffect, useState } from 'react'

const TTL = 30 * 60_000
const cache = new Map<string, { at: number; p: Promise<unknown> }>()

export function dataFile<T>(name: string): Promise<T> {
  const hit = cache.get(name)
  if (hit && Date.now() - hit.at < TTL) return hit.p as Promise<T>
  const p = fetch(`${import.meta.env.BASE_URL}data/${name}`).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json() as Promise<T>
  })
  cache.set(name, { at: Date.now(), p })
  p.catch(() => cache.delete(name))
  return p
}

/** Contenu du fichier ; `failed` si injoignable */
export function useDataFile<T>(name: string): { data?: T; failed?: boolean } {
  const [s, set] = useState<{ data?: T; failed?: boolean }>({})
  useEffect(() => {
    let on = true
    dataFile<T>(name).then((data) => on && set({ data }), () => on && set({ failed: true }))
    return () => { on = false }
  }, [name])
  return s
}
