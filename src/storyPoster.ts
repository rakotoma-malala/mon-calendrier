// Dessin de « Ta story du jour » (1080 × 1920) : le ciel du moment, la date, puis une carte par sujet avec son dessin.
import { flacon } from './art/flacon'
import { piece } from './art/garderobe'
import { paint, type Drawing } from './art/drawing'
import { contrast, mix } from './color'
import { keyToDate } from './dates'
import { newPoster, display, FULL, H, PAD, skin, text, W } from './poster'
import { GLASS, lookOf, moonPath, moonPhase, type Air, type Phase } from './sky'
import { outfitNames, STORY, type StoryItem } from './story'

// Instagram pose son interface en haut et en bas : rien d'important au-dessus de TOP ni au-dessous de BOTTOM
const TOP = 262, BOTTOM = 1640, GAP = 26, CARDS = 560
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export async function drawStory(day: string, items: StoryItem[], sky: { phase: Phase; way: number; air: Air }, now = new Date()): Promise<HTMLCanvasElement> {
  const { c, x, wrap, fit, clip } = await newPoster(), d = keyToDate(day)
  const { stops, ink } = lookOf(sky.phase, sky.air), pale = ink !== '#ffffff', night = sky.phase === 'nuit'
  const g = x.createLinearGradient(0, 0, 0, H)
  stops.forEach((s, i) => g.addColorStop([0, 0.5, 1][i], s))
  x.fillStyle = g; x.fillRect(0, 0, W, H)

  // Le ciel : étoiles, soleil ou lune, nuages
  if (night) { let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 120; i++) { x.globalAlpha = 0.25 + r() * 0.7; x.fillStyle = '#fff'; x.beginPath(); x.arc(r() * W, r() * H, 1.5 + r() * 3, 0, 7); x.fill() } x.globalAlpha = 1 }
  const sx = 884, sy = 420 - Math.sin(Math.PI * sky.way) * 120
  if (sky.air === 'clair' || sky.air === 'gris') {
    const color = night ? '#fdf6df' : sky.phase === 'soir' ? '#ffb070' : sky.phase === 'aube' ? '#ffe2b8' : '#ffeaa0', glow = x.createRadialGradient(sx, sy, 60, sx, sy, 330)
    glow.addColorStop(0, `${color}88`); glow.addColorStop(1, `${color}00`)
    x.fillStyle = glow; x.fillRect(sx - 340, sy - 340, 680, 680)
    x.save(); x.translate(sx, sy); x.globalAlpha = sky.air === 'gris' ? 0.6 : 1
    if (night) { x.fillStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.arc(0, 0, 92, 0, 7); x.fill(); x.fillStyle = color; x.fill(new Path2D(moonPath(moonPhase(now), 92))) }
    else { x.fillStyle = color; x.beginPath(); x.arc(0, 0, 92, 0, 7); x.fill() }
    x.restore()
  }
  if (sky.air !== 'clair') for (const [cx, cy, k] of [[720, 210, 3.4], [880, 380, 2.8], [-60, 160, 3]]) { x.save(); x.translate(cx, cy); x.scale(k, k); x.globalAlpha = pale ? 0.6 : 0.12; x.fillStyle = '#fff'; x.fill(new Path2D('M22 40C8 40 6 24 20 22C22 8 42 4 50 16C62 8 78 16 76 27C90 28 90 40 78 40Z')); x.restore() }

  // La date
  x.fillStyle = ink
  fit(cap(d.toLocaleDateString('fr-FR', { weekday: 'long' })), 172, display, 700)
  x.fillText(cap(d.toLocaleDateString('fr-FR', { weekday: 'long' })), PAD - 6, TOP + 130)
  x.font = text(50, 600); x.fillText(d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), PAD, TOP + 214)

  // Les cartes se partagent la place ; seul, un sujet prend presque toute l'image sans devenir vide
  const n = Math.max(1, items.length), h = Math.min(n === 1 ? 760 : 520, (BOTTOM - CARDS - GAP * (n - 1)) / n), [veil, part] = pale ? GLASS.light : GLASS.dark
  items.forEach((it, i) => {
    const y = CARDS + i * (h + GAP), special = it.k === 'match' && it.kind !== 'autre'
    x.save(); x.beginPath(); x.roundRect(PAD - 24, y, FULL + 48, h, 52); x.clip()
    if (it.k === 'match' && it.kind === 'psg') {
      const b = x.createLinearGradient(0, y, 0, y + h); b.addColorStop(0, '#0a2f78'); b.addColorStop(1, '#001a4d'); x.fillStyle = b; x.fillRect(0, y, W, h)
      x.fillStyle = '#fff'; x.fillRect(832, y, 150, h); x.fillStyle = '#d8121f'; x.fillRect(846, y, 122, h)
    } else if (special) {
      x.fillStyle = '#14161f'; x.fillRect(0, y, W, h)
      for (let k = 0; k < 6; k++) for (let j = 0; j * 40 < h; j++) { x.fillStyle = (k + j) % 2 ? '#fff' : '#14161f'; x.globalAlpha = 0.25 + k * 0.13; x.fillRect(780 + k * 40, y + j * 40, 40, 40) }
      x.globalAlpha = 1; x.fillStyle = '#e10600'; x.fillRect(0, y + h - 10, W, 10)
    } else { x.globalAlpha = part * (pale ? 1 : 0.9); x.fillStyle = veil; x.fillRect(0, y, W, h) }
    x.restore()
    const color = special ? '#fff' : ink, left = PAD + 26

    // À droite : le dessin
    let room = FULL - 52
    const show = (list: { d: Drawing; k: number }[], width: number, cell: number) => {
      room -= width + 24
      list.forEach(({ d: one, k }, j) => { const box = Math.min(cell, h - 60), z = Math.min(box / one.h, cell / one.w) * k; paint(x, one, PAD + FULL - 20 - width + (j + 0.5) * (width / list.length) - (one.w * z) / 2, y + h - 30 - one.h * z - (h - 60 - box) / 2, one.w * z) })
    }
    if (it.k === 'parfum') { const l = it.perfumes.slice(0, 3); show(l.map((p) => { const f = flacon(p); return { d: f, k: 1 } }), l.length > 1 ? 340 : n === 1 ? 420 : 250, l.length > 2 ? 160 : l.length > 1 ? 230 : 620) }
    if (it.k === 'tenue') { const l = it.wears.slice(0, h > 330 ? 4 : 3); show(l.map((w) => ({ d: piece(w), k: 1 })), Math.min(460, 60 + l.length * 160), l.length > 2 ? 150 : 210) }
    if (it.k === 'match') room -= special ? 220 : 0

    // À gauche : le titre, puis le plus gros texte qui tient
    const big = it.k === 'parfum' ? it.perfumes.map((p) => p.name).join(' + ') : it.k === 'tenue' ? outfitNames(it.wears).join(', ') : it.k === 'mot' ? it.text : it.title
    const small = it.k === 'parfum' ? [...new Set(it.perfumes.map((p) => p.brand).filter(Boolean))].join(', ') : it.k === 'match' ? [it.result ?? it.when, it.competition].filter(Boolean).join(' · ') : it.k === 'serie' ? it.progress ?? '' : ''
    const space = h - 52 - 58 - (small ? 58 : 0) - 30
    let px = it.k === 'tenue' ? 58 : 92, lines: string[] = []
    for (; px >= 34; px -= 2) { x.font = display(px); lines = wrap(big, room); if (lines.length * px * 1.06 <= space && lines.every((l) => x.measureText(l).width <= room)) break }
    x.font = display(Math.max(px, 34)); lines = clip(lines, Math.max(1, Math.floor(space / (px * 1.06))))
    const tall = 58 + lines.length * px * 1.06 + (small ? 58 : 0), from = y + (h - tall) / 2
    x.fillStyle = special ? 'rgba(255,255,255,.86)' : mix(ink, stops[1], 0.12); x.font = text(36, 600); x.fillText(STORY[it.k].title, left, from + 36)
    x.fillStyle = color; x.font = display(px); lines.forEach((l, j) => x.fillText(l, left - 3, from + 58 + (j + 0.84) * px * 1.06, room + 20))
    if (small) { x.fillStyle = color; fit(small, 38, (s) => text(s, 600), room); x.fillText(small, left, from + tall - 6, room) }
  })

  // Signature : le damier de la livrée
  const q = 30
  x.fillStyle = skin('--night', '#10131f'); x.fillRect(0, H - 2 * q, W, 2 * q)
  for (let i = 0; i < W / q; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2 === 0) { x.fillStyle = '#fff'; x.fillRect(i * q, H - 2 * q + k * q, q, q) }
  x.fillStyle = skin('--brand', '#d8121f'); x.fillRect(0, H - 2 * q - 8, W, 8)
  x.fillStyle = contrast(ink, stops[2]) < 3 ? '#141722' : ink; x.font = display(46); x.fillText('Paddock', PAD, H - 108)
  return c
}
