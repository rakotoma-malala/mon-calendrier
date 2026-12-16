// Placement des titulaires sur le terrain à partir de la formation (« 4-3-3 ») et du poste ESPN (« LB », « CD-R », « F »…).

export interface PitchPlayer { name: string; num?: string; pos?: string; place?: number }

/** Profondeur : 0 gardien → 5 attaquant */
function depth(pos = '') {
  const p = pos.toUpperCase()
  if (/^G/.test(p)) return 0
  if (/^(CD|D|LB|RB|LWB|RWB|SW|CB)/.test(p)) return 1
  if (/^DM/.test(p)) return 2
  if (/^AM/.test(p)) return 4
  if (/^(F|LF|RF|CF|ST|LW|RW|S)/.test(p)) return 5
  return 3 // CM, LM, RM, M…
}
/** Position latérale, vu de l'équipe qui attaque vers le haut : -2 couloir gauche … 0 axe … 2 couloir droit */
function side(pos = '') {
  const p = pos.toUpperCase()
  if (/^L/.test(p)) return -2 // LB, LM, LF, LW…
  if (/^R/.test(p)) return 2
  if (/-L$/.test(p)) return -1 // CD-L, CM-L…
  if (/-R$/.test(p)) return 1
  return 0
}

/**
 * Lignes du gardien vers l'attaque ; chaque ligne de gauche à droite (pour une équipe qui attaque vers le haut).
 * Sans formation lisible : une ligne par profondeur.
 */
export function pitchLines<P extends PitchPlayer>(players: P[], formation?: string): P[][] {
  const gk = players.filter((p) => depth(p.pos) === 0).slice(0, 1)
  const field = players.filter((p) => !gk.includes(p))
    .sort((a, b) => depth(a.pos) - depth(b.pos) || (a.place ?? 99) - (b.place ?? 99))
  const counts = (formation ?? '').split('-').map(Number).filter((n) => n > 0)
  let lines: P[][]
  if (counts.length && counts.reduce((a, b) => a + b, 0) === field.length) {
    let i = 0
    lines = counts.map((n) => field.slice(i, (i += n)))
  } else {
    const by = new Map<number, P[]>()
    for (const p of field) by.set(depth(p.pos), [...(by.get(depth(p.pos)) ?? []), p])
    lines = [...by.keys()].sort().map((k) => by.get(k)!)
  }
  const lr = (a: P, b: P) => side(a.pos) - side(b.pos) || (a.place ?? 0) - (b.place ?? 0)
  return [gk, ...lines.map((l) => [...l].sort(lr))].filter((l) => l.length)
}

/** « Ousmane Dembélé » → « Dembélé », « Bathusi Jurry Aubaas » → « Aubaas », « Aiden van Wyk » → « van Wyk » */
export const shortName = (n: string) => {
  const parts = n.trim().split(/\s+/)
  if (parts.length < 2) return n
  const i = parts.length - 1
  return /^(van|von|de|da|dos|das|del|di|le|la|el|al|ter|ten|mac)$/i.test(parts[i - 1]) && i > 1 ? `${parts[i - 1]} ${parts[i]}` : parts[i]
}
