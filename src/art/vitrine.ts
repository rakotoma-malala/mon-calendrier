// La vitrine à partager (1080 × 1920) : la collection en rayons éclairés, sur le fond commun des affiches.
import { blankPoster, display, FULL, H, PAD, SOFT, text } from '../poster'
import { paint, type Drawing } from './drawing'

export interface Piece { id: string; name: string; art: Drawing; /** Taille sur l'étagère, de 0 à 1 */ scale?: number; onClick?: () => void }
/** Au-delà, l'image devient illisible : on montre les premiers et on dit combien il en reste */
export const SHELF_MAX = 30

export async function drawVitrine({ title, sub, color, pieces }: { title: string; sub: string; color: string; pieces: Piece[] }): Promise<HTMLCanvasElement> {
  const { c, x, wrap, clip } = await blankPoster(color)
  x.fillStyle = '#fff'; x.font = display(112)
  const head = wrap(title); head.forEach((l, i) => x.fillText(l, PAD, 300 + i * 108))
  let y = 300 + (head.length - 1) * 108 + 66
  x.fillStyle = SOFT; x.font = text(40); x.fillText(sub, PAD, y)
  y += 50
  const shown = pieces.slice(0, SHELF_MAX), wide = shown.some((p) => p.art.w > p.art.h), n = shown.length
  // Peu de pièces : de grands rayons ; beaucoup : on se serre
  const per = wide ? (n <= 4 ? 2 : n <= 12 ? 3 : 4) : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : n <= 25 ? 5 : 6
  const rows = Math.ceil(n / per), step = Math.min(460, (H - 270 - y) / rows), cell = FULL / per, label = per > 4 ? 22 : 26
  // Noms en entier : la place sous l'étagère suit le plus long (quatre lignes au plus)
  x.font = text(label, 600)
  const lines = shown.map((p) => clip(wrap(p.name, cell - 14), 4)), names = Math.max(1, ...lines.map((l) => l.length)) * label * 1.2 + 14
  y += Math.max(0, H - 270 - y - rows * step) / 3 // peu de pièces : un peu plus bas, l'image reste équilibrée
  for (let r = 0; r < rows; r++) {
    const base = y + (r + 1) * step - names
    shown.slice(r * per, (r + 1) * per).forEach((p, i, row) => {
      const cx = PAD + (i + 0.5) * cell, z = Math.min((step - names - 34) / (wide ? p.art.h : 92), (cell - 26) / p.art.w) * (p.scale ?? 1), w = p.art.w * z, h = p.art.h * z
      const g = x.createRadialGradient(cx, base - h / 2, 0, cx, base - h / 2, cell * 0.62)
      g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)')
      x.fillStyle = g; x.fillRect(cx - cell * 0.62, base - step, cell * 1.24, step)
      paint(x, p.art, cx - w / 2, base - h, w)
      x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = text(label, 600)
      lines[r * per + i].forEach((l, k) => x.fillText(l, cx, base + 14 + label * (1.2 * k + 1), cell - 8))
      x.textAlign = 'left'
      if (i === row.length - 1) { x.fillStyle = 'rgba(255,255,255,.86)'; x.fillRect(PAD - 20, base, FULL + 40, 4); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(PAD - 20, base + 4, FULL + 40, 8) }
    })
  }
  if (pieces.length > n) { x.fillStyle = SOFT; x.font = text(36, 600); x.textAlign = 'right'; x.fillText(`et ${pieces.length - n} autres`, PAD + FULL, H - 96); x.textAlign = 'left' }
  return c
}
