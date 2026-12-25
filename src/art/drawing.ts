// Dessins de Paddock (flacons, sneakers, vêtements, voiture) : de simples formes, affichées à l'écran en SVG (`Art`)
// ou peintes sur une affiche à partager (`paint`). Le même dessin partout, et rien à télécharger.
export interface Shape {
  /** Tracé SVG, ou `t` : un texte centré en (`x`, `y`) */
  d?: string; t?: string; x?: number; y?: number; px?: number
  fill: string
  /** Opacité (1 si absente) */
  o?: number
  /** Épaisseur : la forme est un trait, pas un aplat */
  stroke?: number
  /** Ne dessine que ce qui est à l'intérieur de ce tracé */
  clip?: string
}
export interface Drawing { w: number; h: number; shapes: Shape[] }

export const circle = (cx: number, cy: number, r: number, ry = r) => `M${cx - r} ${cy}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`
export const box = (x: number, y: number, w: number, h: number, r = 0) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`

/** Peint un dessin, coin en haut à gauche en (`left`, `top`), sur `width` pixels de large */
export function paint(x: CanvasRenderingContext2D, { w, shapes }: Drawing, left: number, top: number, width: number, font = (px: number) => `italic 800 ${px}px 'Paddock Display', system-ui`) {
  x.save(); x.translate(left, top); x.scale(width / w, width / w); x.lineCap = 'round'; x.lineJoin = 'round'
  for (const s of shapes) {
    x.save()
    if (s.clip) x.clip(new Path2D(s.clip))
    x.globalAlpha *= s.o ?? 1
    if (s.t !== undefined) { x.fillStyle = s.fill; x.font = font(s.px ?? 10); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(s.t, s.x ?? 0, s.y ?? 0) }
    else if (s.stroke) { x.strokeStyle = s.fill; x.lineWidth = s.stroke; x.stroke(new Path2D(s.d)) } else { x.fillStyle = s.fill; x.fill(new Path2D(s.d)) }
    x.restore()
  }
  x.restore()
}
