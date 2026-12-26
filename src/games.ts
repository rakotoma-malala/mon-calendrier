// Règles et textes des scènes plein écran de la page partagée (dessins et gestes : `src/pages/dispo/`).
// Tout est calculé ici, sans écran : le hasard se passe en paramètre (`rnd`), les tests rejouent chaque partie.
import { pick, withLine, type SceneId } from './fun'

type Rnd = () => number

/** Un jeu ouvert puis refermé sans jouer ne compte pas comme trouvé */
export const GAMES: ReadonlySet<SceneId> = new Set<SceneId>(['penalty', 'captcha', 'clutch', 'serpent', 'sauvage'])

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
export const withGoals = (message: string, goals: number, max?: number) => withLine(message, 'buts', `${goals} sur ${SHOTS}`, max)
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
export const withWish = (message: string, w: Wish, max?: number) => withLine(message, 'voeu', `${'★'.repeat(w.stars)} ${w.lot}`, max)

// --- Preuve d'humanité ------------------------------------------------------------------------

export interface Captcha { ask: string; under: string; tiles: [string, string][]; none: string; some: string }
/** Trois grilles où aucune image ne convient. Cocher ou ne rien cocher : on passe au suivant, avec une remarque */
export const captchas = (nick: string): Captcha[] => [
  {
    ask: `Sélectionne toutes les images où ${nick} est à l’heure`, under: 'Rendez-vous à 20 h.',
    tiles: [['🛌', '20 h 00'], ['🚿', '20 h 10'], ['👕', '20 h 20'], ['📱', '« j’arrive »'], ['🎮', '20 h 35'], ['🪞', '20 h 40'], ['🐌', 'en route'], ['🍕', '20 h 55'], ['🚗', 'se gare']],
    none: 'Aucune ? C’est la bonne réponse, et ça fait mal.', some: `Raté. Là, ${nick} avait déjà quarante minutes de retard.`,
  },
  {
    ask: `Sélectionne les moments où ${nick} répond à tes messages`, under: 'Prends ton temps, comme ses réponses.',
    tiles: [['👀', 'vu'], ['🔕', 'silencieux'], ['🪫', '1 %'], ['🏎️', 'GP'], ['📵', 'tunnel'], ['🎧', 'PLK à fond'], ['🛋️', 'sieste'], ['✍️', 'écrit…'], ['👻', 'plus rien']],
    none: 'Exact. Tu commences à connaître.', some: 'Non. Ça, c’était un pouce levé, trois jours après.',
  },
  {
    ask: 'Coche les cases qui contiennent de la motivation', under: 'Un lundi matin, pour être précis.',
    tiles: [['🥱', ''], ['🦥', ''], ['😪', ''], ['🫠', ''], ['🥔', ''], ['🛏️', ''], ['🧦', ''], ['📺', ''], ['☁️', '']],
    none: 'Toujours rien. C’est bien ce qu’on pensait.', some: 'Presque. C’était de la fatigue avec les yeux ouverts.',
  },
]

// --- Le générique -----------------------------------------------------------------------------

export interface Credits { title: string; roles: [string, string][]; end: string[]; bonus: string }
/** Écrit avec ce que la personne a choisi dans sa demande, rien d'autre */
export function credits({ nick, name, motif, when }: { nick: string; name: string; motif: string; when?: string }): Credits {
  const who = name.trim() || 'toi', plan = motif.replace(/^[^\p{L}\d]+/u, '').trim()
  return {
    title: plan || 'Sans titre',
    roles: [
      ['Un film de', nick],
      ['Dans le rôle de la personne en retard', who],
      ['Dans le rôle de la personne qui écrit « j’arrive »', nick],
      ['Scénario', 'écrit en onze secondes, sur un téléphone'],
      ['Décors', when ?? 'date à confirmer, comme toujours'],
      ['Cascades', 'trouver une place pour se garer'],
      ['Effets spéciaux', '« T’es où ? » « En bas. »'],
      ['Costumes', 'les mêmes que la dernière fois'],
      ['Musique', 'PLK, beaucoup trop fort'],
      ['Budget', 'un kebab, sauce comprise'],
    ],
    end: ['Aucun créneau n’a été maltraité pendant le tournage.', 'Toute ressemblance avec une réponse rapide serait purement fortuite.'],
    bonus: 'Il n’y a pas de scène après le générique.\nIl n’y a que toi, encore là.',
  }
}

// --- La file d'attente du drop -----------------------------------------------------------------

export const QUEUE = 48213
/** Place dans la file, `t` de 0 à 1 : elle fond au début, puis chaque place se fait attendre */
export const queueAt = (t: number) => Math.max(1, Math.round(QUEUE * (1 - Math.min(1, t)) ** 4))
export function queueLine(place: number): string {
  if (place > 20000) return 'Ne quitte pas cette page. Ne cligne pas des yeux non plus.'
  if (place > 4000) return 'Ça avance. Quelqu’un devant vient de craquer.'
  if (place > 300) return 'Prépare ta carte bleue, et tes excuses à ta banque.'
  if (place > 12) return 'Tu sens déjà l’odeur du carton neuf.'
  return 'C’est à toi. C’est vraiment à toi.'
}
export const SOLD_OUT = [
  'La dernière paire est partie à la personne juste devant toi. En 39. Elle fait du 44.',
  'Un robot en a pris quatre cents. Il n’a même pas de pieds.',
  'Déjà en revente à 640 €. La boîte est vendue séparément.',
] as const

// --- Le chat de Rocket League --------------------------------------------------------------------

/** Qui parle, et quand (ms) : de plus en plus vite, jusqu'à ce que le chat soit coupé */
export function chatter(nick: string, name: string): { at: number; me: boolean; who: string; text: string }[] {
  const who = name.trim() || 'Toi', other = ['Nice shot!', 'Wow!', 'Close one!', 'Calculated.', 'No problem.', 'Great pass!']
  let at = 150, gap = 620
  return Array.from({ length: 26 }, (_, i) => {
    const line = { at: Math.round(at), me: i % 5 === 3, who: i % 5 === 3 ? who : nick, text: i % 5 === 3 ? '$#@%!' : i % 4 === 2 ? other[Math.floor(i / 4) % other.length] : 'What a save!' }
    at += gap; gap = Math.max(70, gap * 0.86)
    return line
  })
}

// --- Le clutch -----------------------------------------------------------------------------------

export const TARGETS = 5
export interface Spot { x: number; y: number }
/** Prochaine cible (0 à 1 dans l'aire de jeu), jamais collée à la précédente */
export function nextSpot(last: Spot | undefined, rnd: Rnd = Math.random): Spot {
  for (let i = 0; ; i++) {
    const s = { x: rnd(), y: rnd() }
    if (!last || i > 20 || Math.hypot(s.x - last.x, s.y - last.y) > 0.42) return s
  }
}
/** Un tir à côté coûte un peu de temps */
export const MISS = 200
export const fmtClutch = (ms: number) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`
export function clutchVerdict(ms: number): string {
  if (ms < 1900) return 'Ils n’avaient pas fini de charger la partie.'
  if (ms < 2600) return 'Ace. Dans le chat, on n’écrit plus que des points d’interrogation.'
  if (ms < 3400) return 'Clutch. Tes mates disent qu’ils y ont toujours cru.'
  if (ms < 4800) return 'Gagné, mais tout le monde a vieilli.'
  return 'Ils se sont rendus, par ennui.'
}
export const withClutch = (message: string, ms: number, max?: number) => withLine(message, 'clutch', `un contre cinq en ${fmtClutch(ms)}`, max)

// --- Le serpent -----------------------------------------------------------------------------------

export const FIELD = { w: 15, h: 21 }
export type Heading = 'up' | 'down' | 'left' | 'right'
export type Cell = readonly [x: number, y: number]
export interface Snake { body: readonly Cell[]; heading: Heading; meal: Cell; dead: boolean }
const STEP: Record<Heading, Cell> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1]
/** Une case libre au hasard */
function serve(body: readonly Cell[], rnd: Rnd): Cell {
  const free: Cell[] = []
  for (let y = 0; y < FIELD.h; y++) for (let x = 0; x < FIELD.w; x++) if (!body.some((c) => same(c, [x, y]))) free.push([x, y])
  return pick(free, rnd) ?? [0, 0]
}
export function newSnake(rnd: Rnd = Math.random): Snake {
  const body: Cell[] = [[7, 8], [6, 8], [5, 8], [4, 8]]
  return { body, heading: 'right', meal: serve(body, rnd), dead: false }
}
/** Un pas. Les bords se traversent : il ne peut mourir qu'en se mordant. Le demi-tour sur place est ignoré */
export function crawl(s: Snake, turn?: Heading, rnd: Rnd = Math.random): Snake {
  if (s.dead) return s
  const back = turn && STEP[turn][0] === -STEP[s.heading][0] && STEP[turn][1] === -STEP[s.heading][1]
  const heading = turn && !back ? turn : s.heading, [dx, dy] = STEP[heading], [x, y] = s.body[0]
  const head: Cell = [(x + dx + FIELD.w) % FIELD.w, (y + dy + FIELD.h) % FIELD.h], ate = same(head, s.meal)
  const tail = ate ? s.body : s.body.slice(0, -1) // la queue avance : sa case se libère
  if (tail.some((c) => same(c, head))) return { ...s, heading, dead: true }
  const body = [head, ...tail]
  return { body, heading, meal: ate ? serve(body, rnd) : s.meal, dead: false }
}
export const meals = (s: Snake) => s.body.length - 4
/** Temps entre deux pas : il accélère à chaque repas */
export const pace = (eaten: number) => Math.max(80, 170 - eaten * 5)
export function snakeVerdict(eaten: number): string {
  if (eaten === 0) return 'Il est parti le ventre vide.'
  if (eaten < 5) return 'Un ver de terre ambitieux.'
  if (eaten < 12) return 'Une couleuvre correcte.'
  if (eaten < 25) return 'Un boa. On va prévenir les voisins.'
  return 'Il faut appeler un zoo.'
}
export const withSnake = (message: string, eaten: number, max?: number) => withLine(message, 'serpent', `${eaten} repas`, max)

// --- La rencontre sauvage ------------------------------------------------------------------------

export type WildAct = 'cafe' | 'blague' | 'insister' | 'balle'
/** `lazy` = la flemme qu'il lui reste (0 à 100) : plus elle est basse, plus la balle a de chances */
export interface Wild { lazy: number; caught: boolean }
export const WILD_ACTS: [WildAct, string][] = [['cafe', 'Proposer un café'], ['blague', 'Faire une blague'], ['insister', 'Insister'], ['balle', 'Lancer la balle']]
export const catchChance = (lazy: number) => Math.min(0.95, Math.max(0.05, 1 - lazy / 100))
/** Un tour : ce que ça change, et ce qui s'écrit, ligne par ligne. `shakes` = secousses de la balle avant qu'elle s'ouvre (3 = capture) */
export function wildTurn(w: Wild, act: WildAct, nick: string, rnd: Rnd = Math.random): { next: Wild; lines: string[]; shakes?: number } {
  if (act === 'balle') {
    const p = catchChance(w.lazy), r = rnd()
    if (r < p) return { next: { ...w, caught: true }, shakes: 3, lines: ['Tu lances la balle.', `Et hop, ${nick} est dans la balle. Sa réponse, elle, court toujours.`] }
    return { next: w, shakes: r < p + 0.25 ? 2 : r < p + 0.55 ? 1 : 0, lines: ['Tu lances la balle.', r < p + 0.25 ? 'Oh non, c’était si près !' : `${nick} n’a même pas ouvert un œil.`] }
  }
  const lines: string[] = []
  let lazy = w.lazy
  if (act === 'cafe') { lazy -= 24 + rnd() * 16; lines.push('Tu proposes un café.', 'C’est super efficace !') }
  else if (act === 'insister') { lazy += 12; lines.push('Tu insistes.', `${nick} se met en boule. Sa flemme augmente.`) }
  else if (rnd() < 0.6) { lazy -= 12 + rnd() * 18; lines.push('Tu fais une blague.', `${nick} sourit malgré tout.`) }
  else lines.push('Tu fais une blague.', 'Ça n’a aucun effet. Un corbeau passe.')
  const nap = rnd()
  if (nap < 0.2) { lazy += 10; lines.push(`${nick} utilise « Sieste ». Sa flemme remonte un peu.`) }
  else lines.push(`${nick} utilise ${pick(['« Vu à 14 h 02 »', '« On verra »', '« Je te redis »', '« J’ai pas vu l’heure »'], rnd)}. ${pick(['Tu perds patience.', 'Le doute s’installe.', 'Il ne se passe rien, comme d’habitude.'], rnd)}`)
  return { next: { lazy: Math.min(100, Math.max(4, Math.round(lazy))), caught: false }, lines }
}

// --- Recherché --------------------------------------------------------------------------------

/** Étoiles restantes après `idle` ms sans toucher l'écran */
export const HIDE = 900
export const starsLeft = (idle: number) => Math.max(0, 5 - Math.floor(idle / HIDE))
/** Trop de doigts sur l'écran, ou trop longtemps : ils t'ont */
export const caught = (touches: number, ms: number) => touches >= 9 || ms > 18000

// --- La radio de bord ---------------------------------------------------------------------------

/** Ce que répond le stand, dans l'ordre, puis on recommence */
export const radio = (nick: string): string[] => [
  'Copié. On n’a rien compris, mais copié.',
  `${nick} demande si c’est urgent. On a dit non.`,
  'On passe au plan B. Personne ici ne connaît le plan B.',
  'Hamza a repris le micro. Ça va être long.',
  'Laisse-le tranquille, il sait ce qu’il fait. Enfin, on espère.',
]

// --- Le disque ----------------------------------------------------------------------------------

/** Ventes selon les tours de platine : lent au début, puis tout le monde l'a */
export const sold = (turns: number) => Math.round(turns * turns * 350)
export const AWARDS = [
  { at: 50_000, id: 'or', name: 'Disque d’or', line: 'Tu connais la discographie. Et maintenant, elle te connaît.' },
  { at: 100_000, id: 'platine', name: 'Disque de platine', line: 'Ta voisine l’a acheté. Deux fois.' },
  { at: 500_000, id: 'diamant', name: 'Disque de diamant', line: 'Il ne reste plus personne à qui le vendre.' },
] as const
export const award = (sales: number) => AWARDS.findLast((a) => sales >= a.at)

// --- La ligne droite ----------------------------------------------------------------------------

export const TOP_SPEED = 372
/** Vitesse (km/h) après `dt` secondes, pied dessus ou pied levé */
export const drive = (v: number, gas: boolean, dt: number) =>
  gas ? Math.min(TOP_SPEED, v + (96 * (1 - (v / 420) ** 2) + 6) * dt) : Math.max(0, v - (60 + v * 0.35) * dt)
export const gear = (v: number) => (v < 3 ? 'N' : `${Math.min(8, 1 + Math.floor(v / 43))}`)
export const driveVerdict = (v: number) =>
  v >= TOP_SPEED ? 'Et tu arriveras quand même en retard.' : v > 300 ? 'Le radar a cru à un avion.' : v > 180 ? 'Correct. Pour une voie d’insertion.' : v > 60 ? 'Il y a un tracteur derrière qui s’impatiente.' : 'Tu as calé ?'

// --- La roue de l'indécision --------------------------------------------------------------------

export const PLANS = 'ABCDEF'
/** Part sous la flèche (en haut) quand la roue de `n` parts a tourné de `angle` degrés */
export const slice = (angle: number, n: number) => Math.floor(((((-angle % 360) + 360) % 360) / 360) * n) % n

// --- La boule de cristal --------------------------------------------------------------------------

/** Ce qu'on voit, et ce que ça veut dire */
export const fortunes = (nick: string): [seen: string, text: string][] => [
  ['🛋️', `Je vois ${nick}… sur un canapé. C’est flou. Non, c’est net.`],
  ['🐌', 'Je vois un « j’arrive ». Je ne vois personne arriver.'],
  ['👀', 'Je vois un message lu, à 23 h 41. Je vois la réponse, trois jours plus tard.'],
  ['💨', 'Je vois un créneau libre. Je vois quelqu’un d’autre le prendre.'],
  ['🥙', 'Je vois un kebab. C’est peut-être juste moi qui ai faim.'],
  ['⏰', `Je vois ${nick}, à l’heure. Pardon, la boule était sale.`],
]

// --- Le repas ---------------------------------------------------------------------------------------

/** Ce qui est servi, selon le mot tapé en dernier */
export const dish = (text: string) => ({ sushi: '🍣', tacos: '🌮', kebab: '🥙' })[(text.toLowerCase().match(/kebab|tacos|sushi/g)?.at(-1) ?? 'kebab') as 'sushi' | 'tacos' | 'kebab']
export const biteLine = (left: number) => (left > 0.72 ? 'Croque dedans.' : left > 0.45 ? 'Encore.' : left > 0.2 ? 'La sauce coule. Dépêche-toi.' : 'Une dernière bouchée.')

// --- Le contrat --------------------------------------------------------------------------------------

export const contract = (nick: string, name: string) => ({
  who: `Entre ${nick}, qui n’a rien demandé, et ${name.trim() || 'toi'}, qui a réservé la journée.`,
  clauses: ['Durée du travail : jusqu’à ce que l’un des deux s’endorme.', 'Pauses : non.', 'Rémunération : un kebab, à partager.', 'Tenue exigée : confortable.'],
})
/** Une vraie signature a un peu de longueur (px) */
export const SIGNED = 260
