// Fond commun des affiches à partager (1080 × 1920, format story), dessinées sur un canvas : rien ne sort du
// téléphone tant qu'on ne les partage pas. Contenu : `perfumes/poster.ts`, `yearPoster.ts`, `storyPoster.ts` et `art/vitrine.ts`.
export const W = 1080, H = 1920, PAD = 84, FULL = W - 2 * PAD
export const SOFT = 'rgba(255,255,255,.72)'
export const display = (px: number) => `italic 800 ${px}px 'Paddock Display', system-ui`
export const text = (px: number, weight = 500) => `${weight} ${px}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`

/** Le fond et le liseré suivent la livrée choisie (`src/livery.ts`) */
export const skin = (name: string, or: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || or
/** Damier, liseré et halo de la couleur donnée, comme le pass ; `Paddock` en signature */
export async function blankPoster(color: string) {
  const p = await newPoster(), { x } = p
  x.fillStyle = skin('--night', '#10131f'); x.fillRect(0, 0, W, H)
  const g = x.createRadialGradient(W, H, 0, W, H, H * 0.95)
  g.addColorStop(0, `${color}aa`); g.addColorStop(0.75, `${color}00`)
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  const q = 36
  for (let i = 0; i < W / q; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2 === 0) { x.fillStyle = `rgba(255,255,255,${0.95 - (i * q / W) * 0.75})`; x.fillRect(i * q, k * q, q, q) }
  x.fillStyle = skin('--brand', '#d8121f'); x.fillRect(0, q * 2, W, 10)
  x.fillStyle = '#fff'; x.font = display(46); x.fillText('Paddock', PAD, H - 96)
  return p
}

/** Une affiche vide : la police chargée, et de quoi poser du texte */
export async function newPoster() {
  await document.fonts.load(display(80)).catch(() => {})
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')!
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'
  /** Lignes d'un texte sur `width`, dans la police en cours ; un retour à la ligne est gardé */
  const wrap = (s: string, width = FULL) => s.split('\n').flatMap((part) => {
    const lines = ['']
    for (const w of part.split(' ')) { const next = `${lines.at(-1)} ${w}`.trim(); if (x.measureText(next).width > width && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next }
    return lines
  })
  /** Réduit le corps jusqu'à tenir sur la largeur */
  const fit = (s: string, px: number, font: (n: number) => string, width = FULL) => { let n = px; x.font = font(n); while (n > 24 && x.measureText(s).width > width) x.font = font(n -= 2); return n }
  /** `max` lignes au plus ; la dernière se termine par « … » si ça dépasse */
  const clip = (lines: string[], max: number) => (lines.length <= max ? lines : [...lines.slice(0, max - 1), `${lines[max - 1].replace(/[\s,.;:]+$/, '')}…`])
  return { c, x, wrap, fit, clip }
}
