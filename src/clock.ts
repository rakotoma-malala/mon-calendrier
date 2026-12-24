// L'heure qui passe : l'app reste ouverte des jours sur le téléphone, les écrans doivent suivre
// (changement de jour, élément terminé, ligne « maintenant »), y compris au retour sur l'app.
import { useSyncExternalStore } from 'react'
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
