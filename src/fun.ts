// Ton de la page partagée : phrases tirées au hasard, taquineries, easter eggs.
// Règle : les taquineries ne parlent que de ce que la personne a tapé ou choisi, jamais de l'agenda.

export const DEFAULT_NICK = 'Mololo'

/** Choix « On fait quoi ? » : `motif` envoyé = `${emoji} ${label}` */
export const ACTIVITIES = [
  { emoji: '🍻', label: 'Un verre', verb: 'veut boire un verre' },
  { emoji: '🍕', label: 'Manger', verb: 'veut aller manger' },
  { emoji: '☕', label: 'Café', verb: 'veut un café' },
  { emoji: '🎮', label: 'Game', verb: 'veut une game' },
  { emoji: '🏎️', label: 'GP / course', verb: 'veut regarder la course' },
  { emoji: '⚽', label: 'Match', verb: 'veut regarder le match' },
  { emoji: '🎬', label: 'Ciné', verb: 'veut aller au ciné' },
  { emoji: '🛍️', label: 'Shopping', verb: 'veut aller shopper' },
  { emoji: '🌸', label: 'Balade olfactive', verb: 'veut une balade olfactive' },
  { emoji: '🚶', label: 'Petite balade', verb: 'veut une petite balade' },
  { emoji: '🤷', label: 'Surprise', verb: 'a une surprise' },
] as const
export const activityMotif = (a: (typeof ACTIVITIES)[number]) => `${a.emoji} ${a.label}`

/** « 🍻 Sam veut boire un verre » ; motif libre : « Sam · motif » */
export function requestHeadline(name: string, motif: string) {
  const a = ACTIVITIES.find((x) => activityMotif(x) === motif)
  if (a) return `${a.emoji} ${name} ${a.verb}`
  return motif ? `${name} · ${motif}` : `${name} veut te voir`
}

export const pick = <T,>(list: readonly T[], rnd = Math.random) => list[Math.floor(rnd() * list.length)]

export const LINES = {
  title: (n: string) => [`L'agenda de ${n}`, `Le planning ultra-secret de ${n}`, `Les dispos de ${n} (rares, profites-en)`, `${n} Racing · calendrier officiel`, `Booker ${n}, mode d'emploi`],
  intro: [
    'Touche un jour, choisis un créneau, et croise les doigts.',
    'Les créneaux libres partent plus vite que les places au Parc ⭐⭐',
    'Pas besoin de justifier, juste de choisir un emoji.',
    'Réservation en un tour de piste 🏁',
    'Ici on ne demande pas « pourquoi », juste « quand ».',
  ],
  loading: ['Chauffe des pneus…', 'Mise en grille…', 'Vaporisation du planning…', 'Assemblage des briques…'],
  dead: ['Ce lien a pris sa retraite 🪦', 'Lien expiré. Demande le nouveau, gentiment.', 'Ce lien est rentré au stand pour de bon.'],
  freeDay: ['libre toute la journée ✨', 'journée vide, fonce', 'rien de prévu (suspect)', 'grand soleil sur le planning'],
  form: (n: string) => [`On voit ${n} quand ?`, `Book ${n}`, `Un créneau avec ${n}`, `Réserver ${n} (sans frais de dossier)`],
  send: ['Envoyer 🚀', 'Go 🏁', 'Proposer ✌️', 'Lancer la demande 🎯'],
  sent: (n: string) => [`Demande envoyée ✅ ${n} va regarder ça.`, 'Envoyé ! Reste à attendre le verdict des commissaires 🏁', `C'est parti. ${n} répond quand ${n} répond 😌`, 'Demande déposée. Tu verras ici si c\'est validé.'],
  busy: ['Occupé sur ce créneau. Essaie un autre, la persévérance paie.', 'Créneau déjà pris, désolé chef.', 'Ça bloque ici : change d\'horaire.'],
  pending: ['Quelqu\'un est déjà sur le coup, mais tu peux tenter ta chance.', 'Créneau déjà demandé : il y a de la concurrence 👀'],
  maybe: ['Possiblement libre (télétravail) : ça se tente.', 'Peut-être dispo, sur un malentendu ça passe.'],
  invalid: ['Une heure de fin après le début, dans le futur. La machine à remonter le temps est en panne.'],
  mine: ['Mes demandes', 'Mes tentatives', 'Le suivi de mes demandes'],
}

export const STATUS_FUN = {
  pending: '⏳ en délibération',
  accepted: '✅ validé, let\'s go',
  refused: '😴 flemme (désolé)',
  cancelled: '🚫 annulé',
  withdrawn: '↩️ retirée',
}

/** Taquinerie à partir de ce que la personne a saisi (null = rien à dire) */
export function tease(p: { name: string; message?: string; start?: Date; sameWeek?: number }): string | null {
  const text = `${p.name} ${p.message ?? ''}`.toLowerCase()
  if (/\bpsg\b|paris/.test(text)) return 'Ici c\'est Paris ⭐⭐'
  if (/\bkc\b|karmine/.test(text)) return 'KCORP KCORP KCORP 💙'
  if (/gentlemates|\bm8\b/.test(text)) return 'Gentlemates gang 🎩'
  if (/\bf1\b|verstappen|hamilton|leclerc/.test(text)) return 'Lights out and away we go 🏎️'
  if (/lego/.test(text)) return 'Attention à pas marcher sur une brique 🧱'
  if (/parfum|perfume|nez/.test(text)) return 'Ça sent la bonne idée 🌸'
  if (p.start) {
    const h = p.start.getHours()
    if (h >= 1 && h < 6) return 'À cette heure-là ? T\'es sérieux ? 🦉'
    if (h < 8 || (h === 8 && p.start.getMinutes() === 0)) return 'Aussi tôt ? Respect, ou inquiétude.'
    if (p.start.getDay() === 1 && h < 12) return 'Un lundi matin ? T\'es un monstre.'
  }
  if ((p.sameWeek ?? 0) >= 2) return `${p.sameWeek! + 1}e demande cette semaine, quelqu'un est accro 😏`
  return null
}

/** Code tactile ↑↑↓↓←→←→ puis 2 taps (B, A) */
export type Move = 'up' | 'down' | 'left' | 'right' | 'tap'
const KONAMI: Move[] = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'tap', 'tap']
/** Avance dans la séquence ; renvoie la nouvelle position (KONAMI.length = gagné) */
export function konamiStep(pos: number, m: Move): number {
  if (KONAMI[pos] === m) return pos + 1
  if (m !== 'up') return 0
  return pos === 2 ? 2 : 1 // ↑↑↑ : on garde les deux derniers
}
export const KONAMI_LENGTH = KONAMI.length

/** Glissement → direction (null si trop court = tap) */
export function swipe(dx: number, dy: number, min = 30): Move {
  if (Math.abs(dx) < min && Math.abs(dy) < min) return 'tap'
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
}
