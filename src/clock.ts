// L'heure qui passe : l'app reste ouverte des jours sur le téléphone, les écrans doivent suivre
// (changement de jour, élément terminé, ligne « maintenant »), y compris au retour sur l'app.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { today } from './dates'

function subscribe(cb: () => void) {
  const t = setInterval(cb, 20_000)
  document.addEventListener('visibilitychange', cb)
  window.addEventListener('pageshow', cb)
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', cb); window.removeEventListener('pageshow', cb) }
}
/** Jour actuel (AAAA-MM-JJ) : réaffiche le composant quand il change */
export const useToday = () => useSyncExternalStore(subscribe, today)
/** Réaffiche le composant chaque minute */
export const useMinute = () => useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000))

/** Réaffiche le composant chaque heure */
export const useHour = () => useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 3600e3))

/** Au retour sur l'app ou la page (`pageshow` : page que l'iPhone avait gardée en mémoire) */
export function useReturn(fn: () => void) {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const seen = () => { if (document.visibilityState === 'visible') latest.current() }
    const back = (e: PageTransitionEvent) => { if (e.persisted) latest.current() }
    document.addEventListener('visibilitychange', seen)
    window.addEventListener('pageshow', back)
    return () => { document.removeEventListener('visibilitychange', seen); window.removeEventListener('pageshow', back) }
  }, [])
}
