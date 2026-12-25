// Le bilan de l'année en images (1080 × 1920, format story) : une affiche par sujet, ou toute l'année d'un coup.
// Textes et choix des sujets : purs, testés ; dessin sur le fond commun de `src/poster.ts`.
import { blankPoster, display, FULL, PAD, SOFT, text } from './poster'

export interface Poster { k: string; c: string; emoji: string; title: string; big: string; text: string; /** Trop perso pour l'image de toute l'année (budget, travail, journal) */ own?: true }

/** Dans l'app on te parle (« Ton parfum »), sur une image c'est toi qui parles (« Mon parfum »). Ce que tu as écrit ne change pas */
export const inFirstPerson = (p: Poster): Poster => ({
  ...p,
  title: p.title.replace(/(^|\s)([Tt])(on|a|es)(?=\s)/g, (_, a: string, t: string, end: string) => `${a}${t === 'T' ? 'M' : 'm'}${end}`),
  text: p.text.replace(/(^|\.)(\s*)Ton préféré/, '$1$2Mon préféré').replace('depuis ton lien', 'depuis mon lien'),
})

const ROWS = 7
/** Ce qui va sur l'image de toute l'année : jamais le budget, le travail ni le journal */
export const recapRows = (posters: Poster[]) => posters.filter((p) => !p.own).slice(0, ROWS).map(inFirstPerson)

// Instagram pose son interface en haut et en bas : rien d'important au-dessus de TOP ni au-dessous de BOTTOM
const TOP = 250, BOTTOM = 1590
const LABEL = 44, BODY = 46

export async function drawYearPoster(poster: Poster): Promise<HTMLCanvasElement> {
  const p = inFirstPerson(poster), { c, x, wrap, clip } = await blankPoster(p.c)
  // De bas en haut : texte, gros titre, sujet, puis l'emoji dans la place qui reste
  let y = BOTTOM
  if (p.text) {
    x.font = text(BODY); x.fillStyle = 'rgba(255,255,255,.88)'
    const lines = clip(wrap(p.text), 7)
    lines.forEach((l, i) => x.fillText(l, PAD, y - (lines.length - 1 - i) * 64))
    y -= lines.length * 64 + 26
  }
  // Le plus gros corps qui tient en 2 lignes (3 pour un nom long), sans couper un mot
  let px = 260, big: string[] = []
  for (; px >= 72; px -= 8) {
    x.font = display(px); big = wrap(p.big)
    if (big.length <= (px > 120 ? 2 : 3) && big.every((l) => x.measureText(l).width <= FULL)) break
  }
  x.fillStyle = '#fff'
  const lines = clip(big, 4), step = px * 0.94
  if (p.text) y -= px * 0.08 // la jambe d'un « f » ou d'un « p » ne touche pas le texte
  lines.forEach((l, i) => x.fillText(l, PAD - px * 0.03, y - (lines.length - 1 - i) * step, FULL + px * 0.03))
  y -= (lines.length - 1) * step + px * 0.78 + 34
  x.font = text(LABEL, 600); x.fillStyle = SOFT; x.fillText(p.title, PAD, y)
  y -= LABEL + 40
  const size = Math.min(330, y - TOP)
  if (size > 120) { x.font = text(size); x.fillStyle = '#fff'; x.fillText(p.emoji, PAD - size * 0.04, TOP + size * 0.86 + (y - TOP - size) * 0.3) }
  return c
}

export async function drawYear(year: number, posters: Poster[]): Promise<HTMLCanvasElement> {
  const { c, x, fit } = await blankPoster('#d8121f'), rows = recapRows(posters)
  x.fillStyle = SOFT; x.font = text(LABEL, 600); x.fillText('Mon année', PAD, TOP + 40)
  x.fillStyle = '#fff'; x.font = display(300); x.fillText(String(year), PAD - 10, TOP + 290)
  const from = TOP + 420, step = Math.min(168, (BOTTOM - from) / Math.max(1, rows.length - 1)), left = PAD + 116
  rows.forEach((p, i) => {
    const y = from + i * step
    x.fillStyle = '#fff'; x.font = text(68); x.fillText(p.emoji, PAD, y + 6)
    x.fillStyle = SOFT; x.font = text(32, 600); x.fillText(p.title, left, y - 36)
    x.fillStyle = '#fff'; fit(p.big, 62, display, FULL - 116); x.fillText(p.big, left, y + 24, FULL - 116)
  })
  return c
}
