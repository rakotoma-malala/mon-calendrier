// La livrée choisie, posée sur toute l'app ; retirée en quittant Paddock (les pages publiques gardent leurs couleurs).
import { useLayoutEffect } from 'react'
import { liveryOf, liveryVars, LIVERY_KEYS, type Livery } from './livery'
import { useStore } from './store'

export function useLivery(): { livery: Livery; paint: (id: string) => void } {
  const { data, update } = useStore()
  return { livery: liveryOf(data.livery), paint: (id) => update((d) => ({ ...d, livery: id })) }
}

export function LiveryUpkeep() {
  const { livery } = useLivery()
  useLayoutEffect(() => {
    const s = document.documentElement.style
    for (const [k, v] of Object.entries(liveryVars(livery))) s.setProperty(k, v)
    return () => { for (const k of LIVERY_KEYS) s.removeProperty(k) }
  }, [livery])
  return null
}
