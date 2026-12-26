// Ce que partagent les effets de la page partagée : boîte plein écran, toile, place laissée par le clavier.
import { useLayoutEffect, useRef, type CSSProperties } from 'react'

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Pixels de l'écran cachés en haut et en bas quand le clavier est ouvert (iOS ne redimensionne pas la page) */
export interface Hidden { top: number; up: number }
export const hiddenNow = (): Hidden => { const v = window.visualViewport; return { top: v?.offsetTop ?? 0, up: v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0 } }
export const roomVars = (h: Hidden) => ({ '--top': `${h.top}px`, '--up': `${h.up}px` }) as CSSProperties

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
    box.current!.scrollTop = 0 // le navigateur était descendu jusqu'au premier bouton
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

/** Un emoji dessiné une fois, puis recopié : écrire du texte à chaque image coûte cher */
export function emojiStamp() {
  const kept = new Map<string, HTMLCanvasElement>(), dpr = Math.min(3, (devicePixelRatio || 1) * 1.25)
  return (face: string, size: number) => {
    const s = Math.ceil(size / 4) * 4, key = `${face}${s}`, had = kept.get(key)
    if (had) return had
    const c = document.createElement('canvas')
    c.width = c.height = Math.ceil(s * 1.3 * dpr)
    const x = c.getContext('2d')!
    x.scale(dpr, dpr); x.font = `${s}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillText(face, s * 0.65, s * 0.7)
    kept.set(key, c)
    return c
  }
}
