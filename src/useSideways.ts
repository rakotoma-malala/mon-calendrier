import { useEffect, useState } from 'react'

/** Téléphone couché : 1 si le bas du téléphone est à droite, -1 s'il est à gauche. L'angle de l'écran, pas ses proportions : un clavier ouvert les fausse */
function side(): -1 | 0 | 1 {
  if (Math.min(screen.width, screen.height) > 500 || !matchMedia('(pointer: coarse)').matches) return 0
  const a = screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0
  return a === 90 ? 1 : a === 270 || a === -90 ? -1 : 0
}
/** De quel côté le téléphone vient d'être couché. Une page ouverte déjà couchée ne compte pas ; undefined tant que rien n'a bougé */
export function useSideways() {
  const [now, setNow] = useState<-1 | 0 | 1>()
  useEffect(() => {
    let was = side()
    const turn = () => { const s = side(); if (s !== was) { was = s; setNow(s) } }
    const o: EventTarget | undefined = screen.orientation
    o?.addEventListener?.('change', turn)
    window.addEventListener('orientationchange', turn)
    return () => { o?.removeEventListener?.('change', turn); window.removeEventListener('orientationchange', turn) }
  }, [])
  return now
}
