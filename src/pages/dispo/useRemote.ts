// Lecture d'une page publique : à l'ouverture, puis à chaque retour dessus. `null` = lien fermé.
import { useCallback, useEffect, useRef, useState } from 'react'

export function useRemote<T>(read: () => Promise<T | null>) {
  const [value, setValue] = useState<T | null>()
  const [error, setError] = useState<string>()
  const ref = useRef(read)
  ref.current = read
  const load = useCallback(async () => {
    try { setValue(await ref.current()); setError(undefined) } catch (e) { setError((e as Error).message) }
  }, [])
  useEffect(() => {
    void load()
    const back = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load])
  return { value, error, load }
}
