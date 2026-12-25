// Affiche « Mon profil parfum » (1080 × 1920, format story), dessinée sur un canvas : rien ne sort du téléphone
// tant qu'on ne la partage pas.
import { FAMILIES, type PerfumeProfile } from './profile'

const W = 1080, H = 1920, PAD = 84
const INK = '#10131f', SOFT = 'rgba(255,255,255,.72)'
const display = (px: number) => `italic 800 ${px}px 'Paddock Display', system-ui`
const text = (px: number, weight = 500) => `${weight} ${px}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`

export async function drawPoster(p: PerfumeProfile): Promise<HTMLCanvasElement> {
  await document.fonts.load(display(80)).catch(() => {})
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')!
  const main = FAMILIES[p.families[0].family]
  const wrap = (s: string, width: number) => {
    const lines = ['']
    for (const w of s.split(' ')) { const next = `${lines.at(-1)} ${w}`.trim(); if (x.measureText(next).width > width && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next }
    return lines
  }
  /** Réduit le corps jusqu'à tenir sur la largeur */
  const fit = (s: string, px: number, font: (n: number) => string, width: number) => { let n = px; x.font = font(n); while (n > 24 && x.measureText(s).width > width) x.font = font(n -= 2) }

  // Fond : encre, avec la couleur de la famille dominante dans l'angle
  x.fillStyle = INK; x.fillRect(0, 0, W, H)
  const g = x.createRadialGradient(W, H, 0, W, H, H * 0.95)
  g.addColorStop(0, `${main.color}aa`); g.addColorStop(0.75, `${main.color}00`)
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  // Damier et liseré rouge, comme le pass
  const q = 36
  for (let i = 0; i < W / q; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2 === 0) { x.fillStyle = `rgba(255,255,255,${0.95 - (i * q / W) * 0.75})`; x.fillRect(i * q, k * q, q, q) }
  x.fillStyle = '#d8121f'; x.fillRect(0, q * 2, W, 10)

  x.textBaseline = 'alphabetic'; x.textAlign = 'left'
  x.fillStyle = SOFT; x.font = text(40, 600); x.fillText('Mon profil parfum', PAD, 236)
  x.fillStyle = '#fff'; x.font = display(118)
  const title = wrap(p.title, W - 2 * PAD)
  title.forEach((l, i) => x.fillText(l, PAD, 356 + i * 118))
  let y = 356 + (title.length - 1) * 118 + 74
  x.fillStyle = SOFT; x.font = text(36)
  x.fillText(`${p.count} parfums${p.days ? `, ${p.days} jours portés` : ''}`, PAD, y)

  // Familles : une barre pleine largeur, puis la légende des quatre premières
  y += 76
  const shown = p.families.filter((f) => f.part >= 0.03), sum = shown.reduce((n, f) => n + f.part, 0), full = W - 2 * PAD
  x.save(); x.beginPath(); x.roundRect(PAD, y, full, 84, 20); x.clip()
  let left = PAD
  for (const f of shown) { const w = (f.part / sum) * full; x.fillStyle = FAMILIES[f.family].color; x.fillRect(left, y, w - 4, 84); left += w }
  x.restore()
  y += 84 + 72
  p.families.slice(0, 4).forEach((f, i) => {
    const cx = PAD + (i % 2) * (full / 2), cy = y + Math.floor(i / 2) * 92, m = FAMILIES[f.family]
    x.fillStyle = m.color; x.beginPath(); x.arc(cx + 14, cy - 15, 14, 0, 7); x.fill()
    x.fillStyle = '#fff'; x.font = display(54); const pc = `${Math.round(f.part * 100)} %`; x.fillText(pc, cx + 44, cy + 4)
    const w = x.measureText(pc).width; x.fillStyle = SOFT; fit(m.name, 36, (n) => text(n), full / 2 - w - 72); x.fillText(m.name, cx + 60 + w, cy + 2)
  })
  y += 92 * 2 + 30

  const block = (label: string, value: string, max = 2) => {
    x.fillStyle = SOFT; x.font = text(34, 600); x.fillText(label, PAD, y)
    x.fillStyle = '#fff'; x.font = display(58)
    const lines = wrap(value, full).slice(0, max)
    lines.forEach((l, i) => x.fillText(l, PAD, y + 68 + i * 66))
    y += 68 + (lines.length - 1) * 66 + 88
  }
  block('Mes notes', p.notes.slice(0, 4).map((n) => n.name).join(', '))
  if (p.houses.length) block(p.houses.length > 1 ? 'Mes maisons' : 'Ma maison', p.houses.map((h) => h.name).join(', '))
  const miss = p.missing[0]
  if (miss && y < H - 330) block('Ce qu’il me manque', `${FAMILIES[miss.family].name}${miss.idea ? `, comme ${miss.idea.name}` : ''}`)
  x.fillStyle = '#fff'; x.font = display(46); x.fillText('Paddock', PAD, H - 96)
  return c
}
