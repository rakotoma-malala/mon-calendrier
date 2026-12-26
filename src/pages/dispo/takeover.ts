// Ce que partagent les scènes plein écran déclenchées par un mot (briques, vœu, tirs au but, buée).
import { useLayoutEffect, useRef } from 'react'

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Boîte plein écran ouverte au montage : elle passe au-dessus de tout et referme le clavier.
 * `before` s'exécute juste avant l'ouverture, quand la page est encore visible.
 */
export function useTakeover(before?: () => void) {
  const box = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (box.current!.open) return
    before?.()
    box.current!.showModal()
    box.current!.focus() // la boîte elle-même : aucun bouton n'apparaît entouré
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return box
}

/** Toile à la taille de l'écran, en points CSS */
export function screenCanvas(c: HTMLCanvasElement) {
  const w = innerWidth, h = innerHeight, dpr = Math.min(2, devicePixelRatio || 1)
  c.width = w * dpr; c.height = h * dpr
  const x = c.getContext('2d')!
  x.scale(dpr, dpr)
  return { x, w, h, dpr }
}
