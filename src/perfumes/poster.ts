// Affiche « Mon profil parfum », sur le fond commun de `src/poster.ts`
import { FAMILIES, type PerfumeProfile } from './profile'
import { blankPoster, display, FULL, H, PAD, SOFT, text } from '../poster'

export async function drawPoster(p: PerfumeProfile): Promise<HTMLCanvasElement> {
  const { c, x, wrap, fit } = await blankPoster(FAMILIES[p.families[0].family].color)
  x.fillStyle = SOFT; x.font = text(40, 600); x.fillText('Mon profil parfum', PAD, 236)
  x.fillStyle = '#fff'; x.font = display(118)
  const title = wrap(p.title)
  title.forEach((l, i) => x.fillText(l, PAD, 356 + i * 118))
  let y = 356 + (title.length - 1) * 118 + 74
  x.fillStyle = SOFT; x.font = text(36)
  x.fillText(`${p.count} parfums${p.days ? `, ${p.days} jours portés` : ''}`, PAD, y)

  // Familles : une barre pleine largeur, puis la légende des quatre premières
  y += 76
  const shown = p.families.filter((f) => f.part >= 0.03), sum = shown.reduce((n, f) => n + f.part, 0)
  x.save(); x.beginPath(); x.roundRect(PAD, y, FULL, 84, 20); x.clip()
  let left = PAD
  for (const f of shown) { const w = (f.part / sum) * FULL; x.fillStyle = FAMILIES[f.family].color; x.fillRect(left, y, w - 4, 84); left += w }
  x.restore()
  y += 84 + 72
  p.families.slice(0, 4).forEach((f, i) => {
    const cx = PAD + (i % 2) * (FULL / 2), cy = y + Math.floor(i / 2) * 92, m = FAMILIES[f.family]
    x.fillStyle = m.color; x.beginPath(); x.arc(cx + 14, cy - 15, 14, 0, 7); x.fill()
    x.fillStyle = '#fff'; x.font = display(54); const pc = `${Math.round(f.part * 100)} %`; x.fillText(pc, cx + 44, cy + 4)
    const w = x.measureText(pc).width; x.fillStyle = SOFT; fit(m.name, 36, (n) => text(n), FULL / 2 - w - 72); x.fillText(m.name, cx + 60 + w, cy + 2)
  })
  y += 92 * 2 + 30

  const block = (label: string, value: string, max = 2) => {
    x.fillStyle = SOFT; x.font = text(34, 600); x.fillText(label, PAD, y)
    x.fillStyle = '#fff'; x.font = display(58)
    const lines = wrap(value, FULL).slice(0, max)
    lines.forEach((l, i) => x.fillText(l, PAD, y + 68 + i * 66))
    y += 68 + (lines.length - 1) * 66 + 88
  }
  block('Mes notes', p.notes.slice(0, 4).map((n) => n.name).join(', '))
  if (p.houses.length) block(p.houses.length > 1 ? 'Mes maisons' : 'Ma maison', p.houses.map((h) => h.name).join(', '))
  const miss = p.missing[0]
  if (miss && y < H - 330) block('Ce qu’il me manque', `${FAMILIES[miss.family].name}${miss.idea ? `, comme ${miss.idea.name}` : ''}`)
  return c
}
