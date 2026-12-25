// Lire et écrire sur le serveur depuis un écran (app et pages publiques) : seule façon de le faire.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useReturn } from './clock'
import { MissingRpc } from './share'

/**
 * Lecture à l'ouverture, au retour sur l'écran, et quand `again` change.
 * `value` : undefined = pas encore lu, null = fermé. `error` : la dernière lecture a raté (`value` garde la précédente).
 */
export function useRemote<T>(read: () => Promise<T | null>, again?: unknown) {
  const [state, setState] = useState<{ value?: T | null; error?: string }>({})
  const latest = useRef(read)
  latest.current = read
  const turn = useRef(0)
  const load = useCallback(async () => {
    const n = ++turn.current
    // Une réponse lente ne remplace pas celle d'une lecture plus récente
    const set = (f: (s: typeof state) => typeof state) => { if (n === turn.current) setState(f) }
    try { const value = await latest.current(); set(() => ({ value })) } catch (e) { set((s) => ({ ...s, error: (e as Error).message })) }
  }, [])
  useEffect(() => { void load() }, [load, again])
  useReturn(() => void load())
  return { ...state, load }
}

/** Page publique : fonction pas encore installée sur le serveur = rien d'ouvert */
export const closedIfMissing = <T,>(p: Promise<T | null>) => p.catch((e: unknown) => { if (e instanceof MissingRpc) return null; throw e })

/** Un envoi : bouton occupé pendant, puis le message rendu, ou l'erreur */
export function useSend() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string>()
  const run = async (job: () => Promise<string | undefined | void>) => {
    setBusy(true)
    try { setMsg((await job()) ?? undefined) } catch (e) { setMsg(`⚠️ ${(e as Error).message}`) } finally { setBusy(false) }
  }
  return { busy, msg, run }
}
