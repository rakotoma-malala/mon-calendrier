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
  fullDay: (n: string) => [`${n} est booké·e toute la journée, essaie un autre jour.`, 'Journée complète, reviens demain 😴', `Rien de libre : ${n} a une vie, apparemment.`],
  freeDay: ['libre toute la journée ✨', 'journée vide, fonce', 'rien de prévu (suspect)', 'grand soleil sur le planning'],
  form: (n: string) => [`On voit ${n} quand ?`, `Book ${n}`, `Un créneau avec ${n}`, `Réserver ${n} (sans frais de dossier)`],
  send: ['Envoyer 🚀', 'Go 🏁', 'Proposer ✌️', 'Lancer la demande 🎯'],
  sent: (n: string) => [`Demande envoyée ✅ ${n} va regarder ça.`, 'Envoyé ! Reste à attendre le verdict des commissaires 🏁', `C'est parti. ${n} répond quand ${n} répond 😌`, 'Demande déposée. Tu verras ici si c\'est validé.'],
  atWork: (nick: string, from: string, to: string) => [`💼 ${nick} est au taf de ${from} à ${to}… mais fait sûrement rien. Tente un appel 📞`, `💼 Officiellement au travail de ${from} à ${to}. Officieusement ? Appelle, tu verras 📞`, `💼 ${from}–${to} : « réunion importante » (lire : scroll sur le téléphone). Un appel passe crème 📞`],
  busy: ['Occupé sur ce créneau. Essaie un autre, la persévérance paie.', 'Créneau déjà pris, désolé chef.', 'Ça bloque ici : change d\'horaire.'],
  pending: ['Quelqu\'un est déjà sur le coup, mais tu peux tenter ta chance.', 'Créneau déjà demandé : il y a de la concurrence 👀'],
  maybe: [
    '⚠️ Créneau « peut-être » : il y a un truc de prévu, mais rien n\'est sûr. Peut être annulé à tout moment, à tes risques et périls.',
    '⚠️ Attention, zone d\'imprévisibilité : un plan est peut-être déjà calé… ou pas. Réservation à tes risques et périls.',
    '⚠️ Créneau instable : niveau de fiabilité d\'une météo bretonne. Ça peut sauter à tout moment.',
    '⚠️ Peut-être libre, peut-être pas. Même moi je ne sais pas. Tu tentes à tes risques et périls.',
  ],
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

// --- Chaleur : accueil, habitués, mascotte, dates spéciales ---------------------------------

/** Évènement suivi par Mololo (PSG, F1/MotoGP, esport) : uniquement des données publiques du site */
export interface FollowedEvent { section: string; title: string; start: string; tag?: string }
const followed = (e: FollowedEvent) => e.section === 'moto' || e.section === 'esport' || (e.section === 'foot' && /psg|paris s/i.test(e.title))

/** Phrase pour un jour où Mololo a une course / un match (null sinon) */
export function raceNote(events: FollowedEvent[], key: string, nick: string): string | null {
  // Jour local (pas UTC : un match à 00:30 heure de Paris tombe le bon jour) ; tous les matchs du jour, dans l'ordre
  const local = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const day = events.filter((e) => followed(e) && local(e.start) === key).sort((a, b) => a.start.localeCompare(b.start))
  if (!day.length) return null
  const h = (e: FollowedEvent) => new Date(e.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const name = (e: FollowedEvent) => (e.section === 'foot' ? '⚽ PSG' : e.section === 'moto' ? `🏎️ ${e.tag ?? 'Course'}` : `🎮 ${e.tag ?? 'Esport'}`)
  if (day.length > 1) return `${day.map((e) => `${name(e)} à ${h(e)}`).join(', puis ')} : grosse journée d'écran pour ${nick}, prévois l'ambiance`
  const e = day[0]
  if (e.section === 'foot') return `⚽ Match du PSG à ${h(e)} : ${nick} sera devant sa télé, ⭐⭐ oblige`
  if (e.section === 'moto') return `🏎️ ${e.tag ?? 'Course'} à ${h(e)} : ${nick} est peut-être scotché·e à l'écran`
  return `🎮 ${e.tag ?? 'Esport'} à ${h(e)} : ${nick} supporte ses joueurs, prévois l'ambiance`
}

/** Accueil selon le moment, le prénom retenu et les RDV déjà validés */
export function greeting(now: Date, nick: string, name: string, accepted: number): string {
  const h = now.getHours(), wd = now.getDay()
  const who = name ? ` ${name}` : ''
  if (accepted >= 3 && name) return `Re${who} 👋 Encore toi ? ${nick} va finir par te facturer 😏`
  if (h >= 22 || h < 5) return `Bonsoir l'oiseau de nuit${who} 🦉`
  if (wd === 1 && h < 12) return `Bon courage pour ce lundi${who} ☕`
  if (wd === 5) return `Vendredi${who} ! Ça sent l'apéro 🍻`
  if (wd === 0 || wd === 6) return `Bon week-end${who} 😎`
  if (h < 12) return `Bonjour${who} ☀️`
  return name ? `Re${who} 👋` : 'Salut toi 👋'
}

/** Badge d'habitué (compté sur le téléphone de la personne) */
export function badge(accepted: number): string | null {
  if (accepted >= 10) return '🏆 Champion du monde'
  if (accepted >= 3) return '⭐ Habitué'
  if (accepted >= 1) return '🔰 Rookie'
  return null
}

/** Mascotte selon l'état de la page */
export type Mood = 'idle' | 'free' | 'busy' | 'pending' | 'sent' | 'party'
export const MASCOT: Record<Mood, string> = { idle: '🙂', free: '🤩', busy: '😴', pending: '🫣', sent: '🥳', party: '🤪' }

/** Dates et noms spéciaux (anniversaire de Mololo : 26 avril) */
export function dateEgg(key: string | undefined, name: string, nick: string): string | null {
  if (name.trim().toLowerCase() === nick.toLowerCase()) return 'Tu te prends pour qui ? 😂'
  const md = key?.slice(5)
  if (md === '04-26') return `🎂 C'est l'anniversaire de ${nick} ! Le cadeau est obligatoire.`
  if (md === '12-25') return 'Le Père Noël a la priorité ce jour-là 🎅'
  if (md === '12-24') return 'Réveillon : prévois la bûche 🎄'
  if (md === '01-01') return 'Le 1er janvier ? Courage pour la gueule de bois 🥴'
  if (md === '12-31') return 'Réveillon du Nouvel An, gros programme en vue 🎆'
  return null
}

/** Réponses découvertes depuis la dernière visite (une seule fois chacune) */
export function newAnswers(mine: { id: string; status: string }[], seen: Record<string, string>) {
  return mine.filter((r) => (r.status === 'accepted' || r.status === 'refused') && seen[r.id] !== r.status)
}

// --- Easter eggs, saison 2 ------------------------------------------------------------------

/** Mots magiques tapés par la personne : message, pluie éventuelle, mode GP */
export function wordEgg(text: string, nick: string): { msg: string; rain?: string; gp?: boolean } | null {
  const t = text.toLowerCase()
  if (/je t'?aime|jtm|je t’aime/.test(t)) return { msg: `${nick} rougit 😳`, rain: '💖' }
  if (/\bvroum|\bdrs\b/.test(t)) return { msg: 'DRS ouvert, mode GP activé 🏎️💨', rain: '🏁', gp: true }
  if (/siu+\b/.test(t)) return { msg: 'SIUUUU 🐐', rain: '⚽' }
  if (/kebab|tacos|sushi/.test(t)) return { msg: 'Bonne idée, ça c\'est un vrai motif 🤤' }
  if (/flemme/.test(t)) return { msg: 'Toi aussi ? On est pareils 😴' }
  return null
}

/** Moments spéciaux à l'ouverture */
export function timeEgg(now: Date): string | null {
  const h = now.getHours(), m = now.getMinutes()
  if (h === 0 && m === 0) return 'Minuit pile, fais un vœu ✨'
  if ((h === 4 || h === 16) && m === 20) return '4h20… on ne juge pas 🌿'
  if (now.getDate() === 13 && now.getDay() === 5) return 'Vendredi 13… cette page est peut-être hantée 👻'
  return null
}

/** Match du PSG en cours (de l'heure de début à +2 h) */
export function liveMatch(events: FollowedEvent[], now: Date, nick: string): string | null {
  const live = events.find((e) => e.section === 'foot' && /psg|paris s/i.test(e.title) && now.getTime() >= new Date(e.start).getTime() && now.getTime() < new Date(e.start).getTime() + 2 * 3600e3)
  return live ? `🔴 EN DIRECT : ${nick} regarde le match, réponse après le coup de sifflet` : null
}

/** Même heure que la dernière demande ? */
export function habit(lastStart: string | undefined, start: Date | undefined): string | null {
  if (!lastStart || !start) return null
  const l = new Date(lastStart)
  return l.getHours() === start.getHours() && l.getMinutes() === start.getMinutes()
    ? `Encore ${start.getHours()}h ? T'es un être d'habitudes 😏` : null
}

/** Humeurs de la mascotte (appui long) ; licorne 1 fois sur 50 */
export const MASKS = ['😎', '🤠', '🥸', '👽', '🤖', '🤡', '🥳']
export const UNICORN = '🦄'
export const rollMask = (i: number, rnd = Math.random) => (rnd() < 0.02 ? UNICORN : MASKS[i % MASKS.length])
