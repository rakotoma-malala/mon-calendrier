// Objets lâchés sur la page partagée : ils tombent, s'empilent, s'attrapent et se lancent.
// Calcul seul, sans écran ni horloge (dessin et doigt : `src/pages/dispo/Toys.tsx`) ; hasard passé en paramètre.
type Rnd = () => number

/**
 * pile : un tas · rise : des ballons, vers le haut · juggle : une balle à garder en l'air · split : chacun en cache deux plus petits
 * bone : quelqu'un vient le chercher · rainbow : laisse un arc-en-ciel · home : la mascotte, qui rentre chez elle
 */
export type ToyKind = 'pile' | 'rise' | 'juggle' | 'split' | 'bone' | 'rainbow' | 'home'
/** g : pesanteur (px/s²) · bounce : part de vitesse rendue par le sol · stay : temps sans y toucher avant qu'ils s'en aillent (ms) */
export interface Law { g: number; bounce: number; stay: number }
export const LAWS: Record<ToyKind, Law> = {
  pile: { g: 2300, bounce: 0.42, stay: 4500 },
  rise: { g: -760, bounce: 0.3, stay: 5000 },
  juggle: { g: 1250, bounce: 0.66, stay: 2600 },
  split: { g: 2300, bounce: 0.45, stay: 6000 },
  bone: { g: 2300, bounce: 0.4, stay: 1500 },
  rainbow: { g: 1500, bounce: 0.6, stay: 5000 },
  home: { g: 2300, bounce: 0.5, stay: 4000 },
}
/** Au plus long, même si on n'arrête pas de jouer */
export const LONGEST = 45000

export interface Spot { x: number; y: number }
export interface Toy extends Spot { id: number; face: string; vx: number; vy: number; a: number; va: number; r: number; /** Dans une main : rien d'autre que le doigt ne le déplace */ held?: boolean }
/** La bulle de texte, posée en bas de l'écran : les objets s'entassent dessus au lieu de disparaître derrière */
export interface Ledge { left: number; right: number; top: number }
/** Ce qu'on voit de l'écran ; `open` : plus de sol ni de plafond, tout s'en va */
export interface Room { w: number; top: number; floor: number; open?: boolean; ledge?: Ledge }

export interface Toss {
  kind: ToyKind
  faces: readonly string[]
  /** Combien (un par visage sinon), et leur rayon */
  n?: number; size?: number
  /** D'où ils jaillissent ; sinon ils arrivent du bord de l'écran */
  at?: readonly Spot[]
  /** Déjà dans la main : le doigt posé sur l'écran */
  hold?: Spot & { id: number }
  stay?: number
  /** Pour le décor (de la terre) : le doigt passe au travers */
  loose?: boolean
  /** Tête qu'il fait après le premier choc avec le sol */
  hurt?: string
}

let next = 1
export function launch(t: Toss, room: Room, rnd: Rnd = Math.random): Toy[] {
  const n = t.n ?? t.faces.length, up = LAWS[t.kind].g < 0
  return Array.from({ length: n }, (_, i) => {
    const base = t.size ?? 20, r = n > 1 ? base * (0.86 + rnd() * 0.28) : base, face = t.faces[i % t.faces.length], spin = (rnd() - 0.5) * 5
    const toy = { id: next++, face, r, a: n > 1 ? (rnd() - 0.5) * 0.9 : 0, va: n > 1 ? spin : 0, vx: 0, vy: 0 }
    if (t.hold) return { ...toy, x: t.hold.x, y: t.hold.y }
    if (t.at) { const p = t.at[i % t.at.length]; return { ...toy, x: p.x, y: p.y, vx: (rnd() - 0.5) * 620, vy: -260 - rnd() * 620 } }
    const x = r + rnd() * Math.max(1, room.w - 2 * r)
    // Chacun part d'un peu plus loin que le précédent : ils n'arrivent pas tous d'un bloc
    return { ...toy, x: n > 1 ? x : room.w * 0.5, y: up ? room.floor + r + i * r * 1.5 : room.top - r - i * r * 1.1, vx: (rnd() - 0.5) * (n > 1 ? 220 : 60) }
  })
}

/** Repousse un objet hors de la bulle : par le dessus, ou par le côté s'il arrive de là */
function shelf(t: Toy, { left, right, top }: Ledge, bounce: number) {
  const nx = Math.max(left, Math.min(right, t.x)), dx = t.x - nx, dy = t.y - Math.max(top, t.y)
  if (t.y > top && t.x > left && t.x < right) { t.y = top - t.r; t.vy = t.vy > 110 ? -t.vy * bounce : Math.min(t.vy, -140); return } // elle vient d'apparaître : elle le soulève
  const d = Math.hypot(dx, dy)
  if (d >= t.r || d < 0.01) return
  const ux = dx / d, uy = dy / d, v = t.vx * ux + t.vy * uy
  t.x += ux * (t.r - d); t.y += uy * (t.r - d)
  if (v < 0) { const k = v < -110 ? 1 + bounce : 1; t.vx -= ux * v * k; t.vy -= uy * v * k }
  t.va += (t.vx / t.r - t.va) * 0.12
  if (!dx) t.vx *= 0.98
}

/** Posé : sur le sol, ou sur la bulle */
export const landed = (t: Toy, { floor, ledge }: Room) => t.y >= floor - t.r - 1 || (!!ledge && t.x > ledge.left && t.x < ledge.right && t.y >= ledge.top - t.r - 1)

/** Un pas de temps (secondes). `toys` est modifié sur place : jusqu'à soixante fois par seconde, on ne recopie rien */
export function step(toys: Toy[], room: Room, { g, bounce }: Law, dt: number) {
  const drag = g < 0 ? 2.6 : 0.15 // un ballon est retenu par l'air
  for (const t of toys) {
    if (t.held) continue
    t.vy += g * dt
    t.vx *= 1 - drag * dt; t.vy *= 1 - drag * dt
    t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.va * dt
    if (t.x < t.r) { t.x = t.r; t.vx = Math.abs(t.vx) * bounce } else if (t.x > room.w - t.r) { t.x = room.w - t.r; t.vx = -Math.abs(t.vx) * bounce }
    if (room.open) continue
    if (g > 0 && t.y > room.floor - t.r) {
      t.y = room.floor - t.r
      t.vy = t.vy > 110 ? -t.vy * bounce : 0
      t.vx *= 1 - 2.4 * dt
      t.va += (t.vx / t.r - t.va) * Math.min(1, 16 * dt) // il roule
    } else if (g < 0 && t.y < room.top + t.r) {
      t.y = room.top + t.r
      t.vy = t.vy < -110 ? -t.vy * bounce : 0
      t.va *= 1 - 3 * dt
    }
  }
  // Deux passages : au premier, celui du haut écrase celui du bas ; au second, le tas se redresse
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < toys.length; i++) for (let j = i + 1; j < toys.length; j++) {
    const a = toys[i], b = toys[j], min = (a.r + b.r) * 0.95
    let dx = b.x - a.x, dy = b.y - a.y
    if (Math.abs(dx) >= min || Math.abs(dy) >= min || (a.held && b.held)) continue
    let d = Math.hypot(dx, dy)
    if (d >= min) continue
    if (d < 0.01) { dx = 0.01; dy = 0; d = 0.01 } // l'un sur l'autre : on les écarte sur le côté
    const nx = dx / d, ny = dy / d, wa = a.held ? 0 : 1 / (a.r * a.r), wb = b.held ? 0 : 1 / (b.r * b.r), w = wa + wb, push = (min - d) * 0.8 / w
    a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * wb; b.y += ny * push * wb
    const near = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    if (near >= 0) continue
    const hit = (-(1 + (near < -160 ? 0.3 : 0)) * near) / w
    a.vx -= nx * hit * wa; a.vy -= ny * hit * wa; b.vx += nx * hit * wb; b.vy += ny * hit * wb
    a.va *= 0.985; b.va *= 0.985
  }
  // Le poids du tas ne fait pas passer ceux du dessous à travers le sol
  const ledge = g > 0 && !room.open ? room.ledge : undefined
  if (ledge) for (const t of toys) if (!t.held) shelf(t, ledge, bounce)
  if (!room.open) for (const t of toys) if (!t.held) { t.x = Math.min(room.w - t.r, Math.max(t.r, t.x)); t.y = g > 0 ? Math.min(room.floor - t.r, t.y) : Math.max(room.top + t.r, t.y) }
}

/** L'objet sous le doigt, le dernier dessiné d'abord ; `slack` : marge autour, un doigt n'est pas une pointe */
export const under = (toys: readonly Toy[], x: number, y: number, slack = 12) => toys.findLast((t) => Math.hypot(t.x - x, t.y - y) < t.r + slack)

/** Sorti de l'écran, d'un côté ou de l'autre */
export const gone = (t: Toy, h: number) => t.y > h + t.r * 2 || t.y < -t.r * 2.5

/** Vitesse d'un lancer, d'après les derniers points du doigt (`t` en ms) : le geste entier compte, pas le dernier tremblement */
export function throwSpeed(path: readonly (Spot & { t: number })[], max = 2600): { vx: number; vy: number } {
  const a = path[0], b = path.at(-1)
  if (!a || !b || b.t - a.t < 8) return { vx: 0, vy: 0 }
  const s = (b.t - a.t) / 1000, vx = (b.x - a.x) / s, vy = (b.y - a.y) / s, k = Math.min(1, max / Math.max(1, Math.hypot(vx, vy)))
  return { vx: vx * k, vy: vy * k }
}

/** Une balle frappée part du côté opposé au doigt */
export const kick = (t: Toy, x: number): Toy => ({ ...t, vx: t.vx * 0.3 + (t.x - x) * 9, vy: -780, va: (t.x - x) * 0.25 })

const SMALLEST = 13
/** Une poupée s'ouvre : deux plus petites en sortent. Rien, si elle était la dernière */
export function split(t: Toy): Toy[] {
  const r = t.r * 0.72
  return r < SMALLEST ? [] : [-1, 1].map((s) => ({ ...t, id: next++, r, x: t.x + s * r * 0.8, vx: t.vx + s * 210, vy: -430, va: s * 4, held: false }))
}

export const juggleLine = (n: number) =>
  n < 3 ? 'Le banc des remplaçants te va très bien.' : n < 8 ? 'Pas mal. Le district t’observe.' : n < 20 ? 'Le public se lève. Enfin, une personne.' : 'Ne signe rien sans ton agent.'
