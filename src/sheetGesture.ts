// ---------------------------------------------------------------------------
// Geste du panneau du bas : où l'afficher pendant le tirage, et fermer ou revenir au relâché.
// Pur (positions + instants du doigt) pour que les réglages soient testés.
// ---------------------------------------------------------------------------

export interface Sample { y: number; t: number }

/** Point d'arrivée d'un lancer (fonction de projection d'Apple) ; 0,99 = décélération courte, adaptée à un panneau */
export const project = (v: number, d = 0.99) => ((v / 1000) * d) / (1 - d)

/** Au-delà de la limite, le panneau suit de moins en moins (élastique d'iOS) */
export const rubber = (over: number, dim = 300, c = 0.55) => (over * dim * c) / (dim + c * over)

/** Position du panneau pendant le tirage : 1:1 vers le bas, élastique vers le haut */
export const dragPosition = (start: number, dy: number) => (dy >= 0 ? start + dy : start - rubber(-dy))

/** Vitesse (px/s) sur les derniers échantillons */
export function velocity(hist: Sample[]) {
  const a = hist[0], b = hist[hist.length - 1]
  return a && b && b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0
}

/** Au relâché : fermer si le point d'arrivée projeté dépasse la moitié du panneau */
export function shouldClose(position: number, hist: Sample[], height: number) {
  return Math.max(0, position) + project(velocity(hist)) > height * 0.5
}
