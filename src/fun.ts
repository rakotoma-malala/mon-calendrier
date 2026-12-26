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
  title: (n: string) => [`L’agenda de ${n}`, `Le planning ultra-secret de ${n}`, `Les dispos de ${n} (rares, profites-en)`, `${n} Racing · calendrier officiel`, `Booker ${n}, mode d’emploi`],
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
  sent: (n: string) => [`Demande envoyée ✅ ${n} va regarder ça.`, 'Envoyé ! Reste à attendre le verdict des commissaires 🏁', `C’est parti. ${n} répond quand ${n} répond 😌`, 'Demande déposée. Tu verras ici si c’est validé.'],
  atWork: (nick: string, from: string, to: string) => [`💼 ${nick} est au taf de ${from} à ${to}… mais fait sûrement rien. Tente un appel 📞`, `💼 Officiellement au travail de ${from} à ${to}. Officieusement ? Appelle, tu verras 📞`, `💼 ${from}–${to} : « réunion importante » (lire : scroll sur le téléphone). Un appel passe crème 📞`],
  busy: ['Occupé sur ce créneau. Essaie un autre, la persévérance paie.', 'Créneau déjà pris, désolé chef.', 'Ça bloque ici : change d’horaire.'],
  pending: ['Quelqu’un est déjà sur le coup, mais tu peux tenter ta chance.', 'Créneau déjà demandé : il y a de la concurrence 👀'],
  maybe: [
    '⚠️ Créneau « peut-être » : il y a un truc de prévu, mais rien n’est sûr. Peut être annulé à tout moment, à tes risques et périls.',
    '⚠️ Attention, zone d’imprévisibilité : un plan est peut-être déjà calé… ou pas. Réservation à tes risques et périls.',
    '⚠️ Créneau instable : niveau de fiabilité d’une météo bretonne. Ça peut sauter à tout moment.',
    '⚠️ Peut-être libre, peut-être pas. Même moi je ne sais pas. Tu tentes à tes risques et périls.',
  ],
  invalid: ['Une heure de fin après le début, dans le futur. La machine à remonter le temps est en panne.'],
  scratch: [
    'Accès VIP : autorise à annuler à la dernière minute, sans excuse.',
    'Bon pour un tour gratuit. Non échangeable, non remboursable, non réel.',
    'Ticket perdant. Retente ta chance en 2031.',
    'Bravo, tu viens d’abîmer un pass tout neuf.',
    'Le code secret, c’est qu’il n’y a pas de code. Mais bien gratté.',
  ],
  insist: ['Occupé.', 'Toujours occupé.', 'Tu veux que je te fasse un dessin ?', 'Voilà le dessin : 🟥🙅', 'Bon, tu cliques pour le plaisir. Je respecte.'],
  mine: ['Mes demandes', 'Mes tentatives', 'Le suivi de mes demandes'],
}

export const STATUS_FUN: Record<'pending' | 'accepted' | 'refused' | 'cancelled' | 'withdrawn', string> = {
  pending: '⏳ en délibération',
  accepted: '✅ validé, let’s go',
  refused: '😴 flemme (désolé)',
  cancelled: '🚫 annulé',
  withdrawn: '↩️ retirée',
}

/** Espaces insécables autour de « », et avant : ; ! ? — la ponctuation ne part pas seule à la ligne */
export const nb = (t: string) => t.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

/** Une passion de la maison citée par la personne */
const FANS: [RegExp, string][] = [
  [/\bpsg\b|paris/, 'Ici c’est Paris ⭐⭐'],
  [/\bkc\b|karmine/, 'KCORP KCORP KCORP 💙'],
  [/gentlemates|\bm8\b/, 'Gentlemates gang 🎩'],
  [/\bf1\b|verstappen|hamilton|leclerc/, 'Lights out and away we go 🏎️'],
  [/lego/, 'Attention à pas marcher sur une brique 🧱'],
  [/parfum|perfume|\bnez\b/, 'Ça sent la bonne idée 🌸'],
]
export const fanEgg = (text: string): string | null => FANS.find(([re]) => re.test(text.toLowerCase()))?.[1] ?? null

/** Taquinerie à partir de ce que la personne a saisi (null = rien à dire) */
export function tease(p: { name: string; message?: string; start?: Date; sameWeek?: number }): string | null {
  const fan = fanEgg(`${p.name} ${p.message ?? ''}`)
  if (fan) return fan
  if (p.start) {
    const h = p.start.getHours()
    if (h >= 1 && h < 6) return 'À cette heure-là ? T’es sérieux ? 🦉'
    if (h < 8 || (h === 8 && p.start.getMinutes() === 0)) return 'Aussi tôt ? Respect, ou inquiétude.'
    if (p.start.getDay() === 1 && h < 12) return 'Un lundi matin ? T’es un monstre.'
  }
  if ((p.sameWeek ?? 0) >= 2) return `${p.sameWeek! + 1}e demande cette semaine, quelqu’un est accro 😏`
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
export interface FollowedEvent { section: string; title: string; start: string; tag?: string; noTime?: true }
const followed = (e: FollowedEvent) => e.section === 'moto' || e.section === 'esport' || (e.section === 'foot' && /psg|paris s/i.test(e.title))

/** Phrase pour un jour où Mololo a une course / un match (null sinon) */
export function raceNote(events: FollowedEvent[], key: string, nick: string): string | null {
  // Jour local (pas UTC : un match à 00:30 heure de Paris tombe le bon jour) ; tous les matchs du jour, dans l'ordre
  const local = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const day = events.filter((e) => followed(e) && local(e.start) === key).sort((a, b) => a.start.localeCompare(b.start))
  if (!day.length) return null
  const h = (e: FollowedEvent) => (e.noTime ? 'ce jour-là' : `à ${new Date(e.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`)
  const name = (e: FollowedEvent) => (e.section === 'foot' ? '⚽ PSG' : e.section === 'moto' ? `🏎️ ${e.tag ?? 'Course'}` : `🎮 ${e.tag ?? 'Esport'}`)
  if (day.length > 1) return `${day.map((e) => `${name(e)} ${h(e)}`).join(', puis ')} : grosse journée d’écran pour ${nick}, prévois l’ambiance`
  const e = day[0]
  if (e.section === 'foot') return `⚽ Match du PSG ${h(e)} : ${nick} sera devant sa télé, ⭐⭐ oblige`
  if (e.section === 'moto') return `🏎️ ${e.tag ?? 'Course'} ${h(e)} : ${nick} est peut-être scotché·e à l’écran`
  return `🎮 ${e.tag ?? 'Esport'} ${h(e)} : ${nick} supporte ses joueurs, prévois l’ambiance`
}

/** Accueil selon le moment, le prénom retenu et les RDV déjà validés */
export function greeting(now: Date, nick: string, name: string, accepted: number): string {
  const h = now.getHours(), wd = now.getDay()
  const who = name ? ` ${name}` : ''
  if (accepted >= 3 && name) return `Re${who} 👋 Encore toi ? ${nick} va finir par te facturer 😏`
  if (h >= 22 || h < 5) return `Bonsoir l’oiseau de nuit${who} 🦉`
  if (wd === 1 && h < 12) return `Bon courage pour ce lundi${who} ☕`
  if (wd === 5) return `Vendredi${who} ! Ça sent l’apéro 🍻`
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
  if (md === '04-26') return `🎂 C’est l’anniversaire de ${nick} ! Le cadeau est obligatoire.`
  if (md === '04-15') return '15 avril : l’anniversaire de PLK. La playlist est déjà choisie 🎤'
  if (md === '09-05') return 'Un 5 septembre, PLK remplissait le Stade de France. La barre est haute 🏟️'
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

type Egg = { id: SecretId; msg: string; rain?: string; gp?: boolean; dance?: boolean; show?: Show }
/** Extinction des lumières plein écran : un nom en grand, une ligne dessous (`src/pages/dispo/Stage.tsx`) */
export interface Show { title: string; sub: string }
/** Mots magiques tapés par la personne. Majuscules indifférentes, sauf « OM » : quelqu'un qui tape « Omar » ne déclenche rien */
const EGGS: [RegExp, (nick: string) => Egg][] = [
  [/\bmarseille\b/i, () => ({ id: 'om', msg: 'Ce mot fait trembler la page. Littéralement.' })],
  [/\bOM\b/, () => ({ id: 'om', msg: 'Ce mot fait trembler la page. Littéralement.' })],
  [/\bbox,? ?box\b/i, () => ({ id: 'boxbox', msg: 'Box, box !' })],
  [/\bgta(\b|\d|v)/i, (nick) => ({ id: 'gta', msg: `Niveau de recherche ⭐⭐⭐⭐⭐ ${nick} se planque à Vice City, réponse dès que ça se calme.`, rain: '🌴' })],
  [/je t'?aime|jtm|je t’aime/i, (nick) => ({ id: 'amour', msg: `${nick} rougit 😳`, rain: '💖' })],
  [/\bvroum|\bdrs\b/i, () => ({ id: 'vroum', msg: 'DRS ouvert, mode GP activé 🏎️💨', rain: '🏁', gp: true })],
  [/siu+\b/i, () => ({ id: 'siu', msg: 'SIUUUU 🐐', rain: '⚽' })],
  [/kebab|tacos|sushi/i, () => ({ id: 'faim', msg: 'Bonne idée, ça c’est un vrai motif 🤤' })],
  [/flemme/i, () => ({ id: 'flemme', msg: 'Toi aussi ? On est pareils 😴' })],
  // PLK : son nom et ses titres
  [/\bplk\b/i, (nick) => ({ id: 'plk', msg: `PLK dans les enceintes : ${nick} vient de couper toutes ses notifs.`, show: { title: 'PLK', sub: 'Lumières éteintes. Téléphones en l’air.' } })],
  [/petrouchka/i, () => ({ id: 'petrouchka', msg: 'Petrouchka : même les créneaux se mettent à danser 🪆', rain: '🪆', dance: true })],
  [/\bpilote\b/i, () => ({ id: 'pilote', msg: 'Pilote, avec Hamza à la radio. Mode GP activé 🏎️', rain: '🎧', gp: true })],
  [/\benna\b|grand gar[cç]on|chambre 140|\b2069\b|\bt[ée]n[ée]breux\b/i, () => ({ id: 'disque', msg: 'Tu connais la discographie. Cette demande passe disque d’or 💿', rain: '💿' })],
  // Ceux qui prennent tout l'écran (SCENES)
  [/\bl[ée]gos?\b/i, () => ({ id: 'lego', msg: 'Attention à pas marcher sur une brique 🧱' })],
  [/genshin/i, (nick) => ({ id: 'voeu', msg: `Un vœu est parti. ${nick} décline toute responsabilité sur le tirage 🌠` })],
  [/\bp[ée]nalt(y|ys|ies)\b/i, () => ({ id: 'penalty', msg: 'Tout le stade retient son souffle ⚽' })],
  [/parfum|perfume/i, () => ({ id: 'brume', msg: 'Ça sent la bonne idée 🌸' })],
]
/** Le dernier mot tapé l'emporte : « Petrouchka de PLK » fait donc les deux au fil de la frappe */
export const wordEgg = (text: string, nick: string): Egg | null =>
  EGGS.map(([re, egg]) => ({ at: text.search(re), egg })).filter((x) => x.at >= 0).sort((a, b) => b.at - a.at)[0]?.egg(nick) ?? null

/** Mots qui ouvrent une scène plein écran (`src/pages/dispo/`) */
export const SCENES = ['lego', 'voeu', 'penalty', 'brume'] as const
export type SceneId = (typeof SCENES)[number]

/** Rendez-vous d'1 h 40 pile (« HH:MM ») : 140, comme la chambre */
export const room140 = (start: string, end: string): string | null =>
  minutes(end) - minutes(start) === 100 ? '1 h 40 pile. Chambre 140, voilà ta clé 🔑' : null

/** Moments spéciaux à l'ouverture */
export function timeEgg(now: Date): { id: SecretId; msg: string } | null {
  const h = now.getHours(), m = now.getMinutes()
  if (h === 0 && m === 0) return { id: 'minuit', msg: 'Minuit pile, fais un vœu ✨' }
  if ((h === 4 || h === 16) && m === 20) return { id: 'quatre20', msg: '4h20… on ne juge pas 🌿' }
  if (now.getDate() === 13 && now.getDay() === 5) return { id: 'vendredi13', msg: 'Vendredi 13… cette page est peut-être hantée 👻' }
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
    ? `Encore ${start.getHours()}h ? T’es un être d’habitudes 😏` : null
}

/** Humeurs de la mascotte (appui long) ; licorne 1 fois sur 50 */
export const MASKS = ['😎', '🤠', '🥸', '👽', '🤖', '🤡', '🥳']
export const UNICORN = '🦄'
export const rollMask = (i: number, rnd = Math.random) => (rnd() < 0.02 ? UNICORN : MASKS[i % MASKS.length])

// --- Saison 3 : le pass, le jeu des feux, le carnet de chasse ---------------------------------

export type SecretId = 'feux' | 'gratter' | 'cordon' | 'taps' | 'masque' | 'chute' | 'sieste' | 'haut' | 'konami' | 'insiste' | 'indecis' | 'marathon'
  | 'moi' | 'fan' | 'vroum' | 'boxbox' | 'om' | 'gta' | 'siu' | 'amour' | 'faim' | 'flemme' | 'plk' | 'petrouchka' | 'pilote' | 'disque' | 'chambre'
  | 'lego' | 'voeu' | 'penalty' | 'brume' | 'penche'
  | 'licorne' | 'tampon' | 'revenant' | 'minuit' | 'quatre20' | 'vendredi13' | 'anniv' | 'vip' | 'cinq' | 'var' | 'foule'
interface Secret { emoji: string; name: string; hint: string; word?: boolean; rare?: boolean }

/**
 * Tous les secrets. `hint` = indice du carnet, une devinette (jamais le geste ni le mot) ; `word` = à écrire dans une demande ;
 * `rare` = dépend de la chance ou de la date : montré une fois trouvé, jamais compté dans le total.
 */
export const SECRETS: Record<SecretId, Secret> = {
  feux: { emoji: '🚦', name: 'Le départ arrêté', hint: 'Cinq rouges, puis plus rien. Tout part d’une ligne, et de ta patience.' },
  gratter: { emoji: '🪙', name: 'Le pass à gratter', hint: 'Au tabac, on fait ça avec une pièce. Ici, un doigt suffit.' },
  cordon: { emoji: '🎗️', name: 'Le cordon', hint: 'Ça se porte autour du cou, jusqu’au jour où ça lâche.' },
  taps: { emoji: '👆', name: 'Les sept coups', hint: 'Toc toc. Une fois par jour de la semaine.' },
  masque: { emoji: '🎭', name: 'Le masque', hint: 'Quelqu’un ici a plusieurs visages. Il ne les montre qu’à ceux qui s’attardent.' },
  chute: { emoji: '🤕', name: 'La chute', hint: 'La gravité marche aussi sur les emojis.' },
  sieste: { emoji: '💤', name: 'La sieste', hint: 'Ne fais rien, longtemps. Puis gâche le moment.' },
  haut: { emoji: '👀', name: 'Là-haut', hint: 'Au sommet, il reste toujours quelque chose au-dessus.' },
  konami: { emoji: '🕹️', name: 'Le code Konami', hint: '1986. Dix gestes que les vrais joueurs ont encore dans les doigts.' },
  insiste: { emoji: '🙅', name: 'Insister', hint: 'Non, c’est non. Mais à partir de combien de fois ?' },
  indecis: { emoji: '🤌', name: 'La stratégie Ferrari', hint: 'Plan A, plan B, plan C… Certaines écuries ne s’arrêtent jamais.' },
  marathon: { emoji: '🕰️', name: 'Le marathon', hint: '42 km, c’est long. Ton rendez-vous peut faire pire.' },
  moi: { emoji: '🪞', name: 'L’usurpation', hint: 'Ici, un seul nom n’a pas besoin de rendez-vous.', word: true },
  fan: { emoji: '💙', name: 'Vrai fan', hint: 'Prouve que tu connais la maison : qu’est-ce qu’on y aime ?', word: true },
  vroum: { emoji: '🏎️', name: 'Le mode GP', hint: 'Tous les pilotes le disaient avant de savoir parler.', word: true },
  boxbox: { emoji: '🛞', name: 'L’arrêt au stand', hint: 'À la radio, un mot dit deux fois, et tout le garage se met à courir.', word: true },
  om: { emoji: '🫨', name: 'Le séisme', hint: 'Ici deux étoiles, là-bas une seule. Ne dis surtout pas où.', word: true },
  gta: { emoji: '🌴', name: 'Vice City', hint: 'Treize ans d’attente entre le cinquième et le sixième.', word: true },
  siu: { emoji: '🐐', name: 'Le cri', hint: 'Il court, il saute, il se retourne, il crie.', word: true },
  amour: { emoji: '💖', name: 'La déclaration', hint: 'Dis-le, et quelqu’un changera de couleur.', word: true },
  faim: { emoji: '🌮', name: 'Le vrai motif', hint: 'Emballé, roulé ou à la broche : trois façons de me convaincre.', word: true },
  flemme: { emoji: '😴', name: 'La flemme', hint: 'Rien que l’écrire, c’est déjà trop d’effort.', word: true },
  plk: { emoji: '🎤', name: 'Lumières éteintes', hint: 'Trois lettres, et tout le stade sort son téléphone.', word: true },
  petrouchka: { emoji: '🪆', name: 'Tout le monde danse', hint: 'Un ballet russe, mais avec des basses.', word: true },
  pilote: { emoji: '🎧', name: 'La radio de bord', hint: 'D’une main il tient le volant, de l’autre un couplet.', word: true },
  disque: { emoji: '💿', name: 'Disque d’or', hint: 'Un enfant devenu grand, une année lointaine, un numéro de porte. Un seul suffit.', word: true },
  chambre: { emoji: '🔑', name: 'La chambre 140', hint: 'Ni l’heure ni le jour : ici, c’est la durée qui ouvre la porte.' },
  lego: { emoji: '🧱', name: 'La page en briques', hint: 'Danois, increvable, et redoutable pieds nus dans le noir.', word: true },
  voeu: { emoji: '🌠', name: 'Le vœu', hint: 'Un monde gratuit, où tout le monde finit par payer pour une étoile filante.', word: true },
  penalty: { emoji: '🥅', name: 'La séance', hint: 'Onze mètres, un ballon, et une seule personne en face.', word: true },
  brume: { emoji: '🌫️', name: 'Le pschitt', hint: 'Trois notes sans musique : une de tête, une de cœur, une de fond.', word: true },
  penche: { emoji: '🙃', name: 'La page penchée', hint: 'Elle ne tient droit que si toi aussi.' },
  licorne: { emoji: '🦄', name: 'La licorne', hint: '', rare: true },
  tampon: { emoji: '🎫', name: 'Le billet composté', hint: '', rare: true },
  revenant: { emoji: '👻', name: 'Le revenant', hint: '', rare: true },
  minuit: { emoji: '✨', name: 'Minuit pile', hint: '', rare: true },
  quatre20: { emoji: '🌿', name: '4h20', hint: '', rare: true },
  vendredi13: { emoji: '🕸️', name: 'Vendredi 13', hint: '', rare: true },
  anniv: { emoji: '🎂', name: 'L’anniversaire', hint: '', rare: true },
  vip: { emoji: '👑', name: 'Accès total', hint: '', rare: true },
  cinq: { emoji: '🌟', name: 'Cinq étoiles', hint: '', rare: true },
  var: { emoji: '📺', name: 'L’assistance vidéo', hint: '', rare: true },
  foule: { emoji: '🙌', name: 'Le public', hint: '', rare: true },
}
export const SECRET_IDS = Object.keys(SECRETS) as SecretId[]
export const SECRET_TOTAL = SECRET_IDS.filter((id) => !SECRETS[id].rare).length
export const secretCount = (found: Iterable<SecretId>) => [...found].filter((id) => SECRETS[id] && !SECRETS[id].rare).length

/** « 0,243 s » */
export const fmtReaction = (ms: number) => `${(ms / 1000).toFixed(3).replace('.', ',')} s`

/** Verdict du départ arrêté (null = faux départ) */
export function startVerdict(ms: number | null): string {
  if (ms === null) return 'Pénalité de 5 secondes. Les commissaires ont tout vu.'
  if (ms < 200) return 'Meilleur que Leclerc. Ferrari va t’appeler.'
  if (ms < 260) return 'Niveau pilote : tu gagnes deux places avant le premier virage.'
  if (ms < 330) return 'Bon départ, tu gardes ta position.'
  if (ms < 450) return 'Milieu de peloton. Solide, sans plus.'
  if (ms < 700) return 'Tu répondais à un message ?'
  return 'Le peloton est déjà au virage 3.'
}

/** Ligne de jeu dans le petit mot : une seule par jeu (remplacée si elle y est déjà), dans la limite de longueur */
function withLine(message: string, mark: string, text: string, max: number): string {
  const line = `${mark} : ${text}`
  const rest = message.split('\n').filter((l) => !l.startsWith(`${mark} : `)).join('\n')
  return `${rest.slice(0, max - line.length - 1)}${rest ? '\n' : ''}${line}`
}
export const withReaction = (message: string, ms: number, max = 500) => withLine(message, '🚦 Mon départ', fmtReaction(ms), max)
export const withGoals = (message: string, goals: number, max = 500) => withLine(message, '🥅 Mes tirs au but', `${goals} sur ${SHOTS}`, max)
export const withWish = (message: string, w: Wish, max = 500) => withLine(message, '🌠 Mon vœu', `${'★'.repeat(w.stars)} ${w.lot}`, max)

/** Record lu dans un petit mot (ms), null s'il n'y en a pas */
export function readReaction(message = ''): number | null {
  const m = message.match(/🚦 Mon départ : (\d+),(\d{3}) s/u)
  return m ? +m[1] * 1000 + +m[2] : null
}
/** Meilleur départ de chaque personne, du plus rapide au plus lent */
export function rivals(rows: { name: string; message?: string }[]): { name: string; ms: number }[] {
  const best = new Map<string, number>()
  for (const r of rows) { const ms = readReaction(r.message); if (ms) best.set(r.name, Math.min(ms, best.get(r.name) ?? Infinity)) }
  return [...best].map(([name, ms]) => ({ name, ms })).sort((a, b) => a.ms - b.ms)
}

/** Durée de l'arrêt au stand */
export const pitVerdict = (s: number) =>
  s > 4 ? 'Un écrou coincé. Ferrari prend des notes.' : s < 2 ? 'Record du monde en danger.' : 'Propre. Elle repart en tendres.'

const minutes = (hhmm: string) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5)
/** Rendez-vous de plus de 8 h (« HH:MM ») */
export function marathon(start: string, end: string): string | null {
  return minutes(end) - minutes(start) > 8 * 60 ? 'C’est un rendez-vous ou un CDI ?' : null
}

/** Retour après une longue absence */
export const comeback = (days: number): string | null =>
  days >= 30 ? `Un revenant 👻 ${days} jours sans nouvelles, on allait donner ton baquet à quelqu’un d’autre.` : null

// --- VIP : un prénom de la liste, et toute la page devient une salle de concert ----------------

/** Empreinte d'un prénom (minuscules, sans accents). Le dépôt est public : les prénoms n'y sont pas écrits en clair. */
export function nameHash(word: string): number {
  let h = 0x811c9dc5
  for (const c of word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0
  return h
}
/** Pour ajouter quelqu'un : son `nameHash('prénom')` */
const VIPS = [0x963a4cf1]
/** Prénom VIP trouvé dans ce que la personne a tapé (tel quel), null sinon */
export const vipName = (name: string, list: readonly number[] = VIPS): string | null =>
  name.split(/[^\p{L}]+/u).find((w) => w && list.includes(nameHash(w))) ?? null

/** Les phrases de la page, version VIP : mêmes clés que LINES, le reste ne change pas */
export const VIP_LINES: typeof LINES = {
  ...LINES,
  intro: ['Cette version de la page n’existe que pour toi. Les autres ont la normale.', 'Touche une date, choisis ton créneau. Le videur s’occupe du reste.'],
  form: (n) => [`Ta date avec ${n}`, 'La loge, c’est pour quand ?', 'On te garde quelle place ?'],
  send: ['Passer devant tout le monde 👑', 'Couper la file 👑'],
  sent: (n) => [`Demande envoyée tout en haut de la pile 👑 ${n} la verra en premier.`, `C’est noté sur la liste. ${n} déroule le tapis rouge.`],
  // Un VIP peut demander même un créneau pris : la page ne promet que l'envoi, pas la réponse
  busy: ['Créneau occupé. Pour toi, la demande part quand même : reste à voir si ça se décale.', 'Il y a déjà quelque chose ici. Toi, tu peux demander quand même. Au pire, on te dit flemme.'],
  fullDay: () => ['Journée complète, sauf pour toi.', 'Tout est pris. Toi, tu peux forcer l’entrée.'],
  insist: ['On pousse les murs pour toi 👑', 'Oui, c’est bien noté.', 'Trois fois ? À ce stade, c’est toi le videur.', 'Le créneau a compris le message.', 'Bon, tu cliques pour le plaisir. Je respecte.'],
  mine: ['Tes places', 'Tes entrées'],
}
export const VIP_GREET = ['T’es sur la liste. Entre, le videur te connaît.', 'Pas de file d’attente pour toi.', 'Ta loge est prête, il manque juste la date.'] as const
export const VIP_STATUS: typeof STATUS_FUN = {
  pending: '👑 en haut de la pile',
  accepted: '✅ entrée des artistes',
  refused: '😴 flemme, avec les honneurs',
  cancelled: '🚫 concert annulé',
  withdrawn: '↩️ place rendue',
}
/** Demandes reçues : la liste VIP passe vraiment devant (l'ordre du reste ne bouge pas) */
export const vipFirst = <T extends { name: string }>(rows: readonly T[], list?: readonly number[]): T[] =>
  [...rows].sort((a, b) => +!!vipName(b.name, list) - +!!vipName(a.name, list))

// --- Séance de tirs au but -------------------------------------------------------------------

export const SHOTS = 5
/** Où part le ballon : x de -1 (poteau gauche) à 1 (poteau droit), y de 0 (pelouse) à 1 (barre) */
export interface Shot { x: number; y: number }
/** Côté où plonge le gardien (-1 gauche, 0 au milieu, 1 droite), vu du tireur */
export type Side = -1 | 0 | 1
export type ShotResult = 'goal' | 'saved' | 'post' | 'out'

/**
 * Le ballon part où pointe le doigt ; la vitesse du geste donne la hauteur.
 * `reach` = distance du ballon au but, en demi-largeurs de but. Null si le geste ne monte pas.
 */
export function aim(dx: number, up: number, ms: number, reach: number): Shot | null {
  if (up < 24) return null
  return { x: (dx / up) * reach, y: Math.max(0.06, Math.hypot(dx, up) / Math.max(ms, 30) / 3.2) }
}
/** Le gardien retient ton dernier tir, une fois sur deux environ */
export const dive = (last?: Shot, rnd: () => number = Math.random): Side =>
  last && rnd() < 0.45 ? (Math.abs(last.x) < 0.3 ? 0 : last.x < 0 ? -1 : 1) : ([-1, 0, 1] as const)[Math.floor(rnd() * 3)]
/** Les lucarnes et le ras du poteau restent hors de portée du gardien */
export function shoot({ x, y }: Shot, side: Side): ShotResult {
  const far = Math.max(Math.abs(x), y)
  if (far > 1.06) return 'out'
  if (far > 0.96) return 'post'
  if (side === 0) return Math.abs(x) < 0.3 ? 'saved' : 'goal'
  const d = x * side
  return d > 0.12 && d < 0.82 && y < 0.8 ? 'saved' : 'goal'
}
export const SHOT_LINES: Record<ShotResult, string[]> = {
  goal: ['Au fond.', 'Prise à contre-pied.', 'Imparable.', 'Le filet a tremblé.'],
  saved: ['Arrêté. Il avait lu dans tes yeux.', 'Les gants ont parlé.', 'Trop gentil, ce tir.'],
  post: ['Poteau. Ça ne compte pas, mais c’était beau.', 'Le montant dit non.'],
  out: ['En tribune. Quelqu’un repart avec un ballon.', 'Il est parti voir la Lune.'],
}
export const goalsVerdict = (goals: number) => [
  'Le gardien n’a même pas sali son maillot.', 'Un but. On va dire que le terrain était gras.', 'Deux. On garde ça entre nous.',
  'Trois. Solide, sans plus.', 'Quatre. Le sélectionneur a noté ton nom.', 'Cinq sur cinq. Le gardien demande son transfert.',
][goals]

// --- Le vœu ----------------------------------------------------------------------------------

export interface Wish { stars: 3 | 4 | 5; lot: string }
/** Un 5 étoiles sur 40 vœux, garanti au 40e */
export const PITY = 40
const LOTS: Record<Wish['stars'], (nick: string) => string[]> = {
  3: () => ['un café tiède', 'un « on verra » officiel', 'un parapluie en carton', 'une chaussette, la gauche', 'un ticket de caisse illisible', 'une place debout', 'un stylo qui ne marche plus'],
  4: () => ['le droit de choisir le film', 'la dernière part, sans débat', 'la place côté fenêtre', 'dix minutes de retard pardonnées', 'le chargeur, le bon'],
  5: (nick) => [`${nick}, à l’heure`, `une réponse de ${nick} dans la minute`],
}
/** `since` = vœux déjà faits depuis le dernier 5 étoiles */
export function makeWish(since: number, nick: string, rnd: () => number = Math.random): Wish {
  const r = rnd()
  const stars = since + 1 >= PITY || r < 1 / PITY ? 5 : r < 0.2 ? 4 : 3
  return { stars, lot: pick(LOTS[stars](nick)) }
}
export const wishVerdict = (stars: Wish['stars']) =>
  ({ 3: 'Classique.', 4: 'Pas mal. Garde-le précieusement.', 5: 'Personne ne va te croire. Fais une capture.' })[stars]
