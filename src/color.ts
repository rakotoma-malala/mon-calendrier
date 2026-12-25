// Calculs de couleur : contraste lisible (WCAG), mélange, fond d'affiche. Purs, testés.
import type { CSSProperties } from 'react'
export const INK = '#141722', PAPER = '#ffffff'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** `t` = part de `b` dans le mélange (0 à 1) */
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}` }
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
/** Rapproche `color` de `toward` jusqu'à se lire sur (ou sous) `other` */
export function until(color: string, other: string, toward: string, min = 4.5) {
  let c = color
  for (let t = 0; t <= 1 && contrast(c, other) < min; t += 0.04) c = mix(color, toward, t)
  return c
}

/** Fond plein d'une affiche et couleur de son texte : encre sur les couleurs claires, blanc ailleurs (couleur foncée au besoin) */
export const posterOf = (color: string): { bg: string; ink: string } => (contrast(color, INK) >= 5.6 ? { bg: color, ink: INK } : { bg: until(color, PAPER, '#0b0d14'), ink: PAPER })
/** La même, en style : `--c` et l'encre */
export const paper = (color: string) => { const { bg, ink } = posterOf(color); return { '--c': bg, color: ink } as CSSProperties }
