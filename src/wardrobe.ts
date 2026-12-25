// ---------------------------------------------------------------------------
// Garde-robe : le vêtement et sa couleur (séparés tout seuls dans ce qui est déjà saisi), le rangement par
// vêtement, les exemplaires, et la tenue du jour. Règles pures, testées.
// ---------------------------------------------------------------------------
import type { Wear, WearKind } from './types'
import { daysBetween } from './dates'
import { lastWorn, seasonOf, type Log } from './perfumes/log'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const MULTI = 'conic-gradient(#d42a32, #f3cf2f, #2f9e55, #2f6fde, #d42a32)'
/** Mots de couleur (sans accent) → teinte de la pastille */
const TINTS: [RegExp, string][] = [
  [/^(marine|navy)$/, '#22305c'], [/^(noire?s?|black)$/, '#17181c'], [/^(blancs?|blanches?|white)$/, '#ffffff'], [/^anthracite$/, '#3c4046'], [/^(grise?s?|grey|gray)$/, '#9a9da3'],
  [/^(bleue?s?|blue)$/, '#2f6fde'], [/^turquoises?$/, '#2ec4b6'], [/^(rouges?|red)$/, '#d42a32'], [/^(bordeaux|burgundy)$/, '#6d1a2d'], [/^corail$/, '#ff7f66'],
  [/^(vert(e|s|es)?|green)$/, '#2f9e55'], [/^(kaki|khaki|olives?)$/, '#6b6f3a'], [/^(jaunes?|yellow)$/, '#f3cf2f'], [/^(moutarde|ocre)$/, '#d09c22'], [/^oranges?$/, '#f27b21'], [/^(roses?|pink)$/, '#f08bb4'],
  [/^(violet(te)?s?|purple|mauves?|lilas|lavande)$/, '#7d4fc4'], [/^(marrons?|brown|chocolat)$/, '#6b4428'], [/^(camel)$/, '#b98348'], [/^(beiges?|sable|sand)$/, '#dcc7a1'], [/^taupe$/, '#8d7f71'],
  [/^(creme|cream|ecrue?s?|ivoire)$/, '#f3ead6'], [/^(doree?s?|gold)$/, '#cfa43a'], [/^(argentee?s?|argent|silver)$/, '#bfc4ca'], [/^multicolores?$/, MULTI],
]
const word = (t: string) => plain(t).replace(/[(),.:;]/g, '')
const tint = (w: string) => TINTS.find(([r]) => r.test(w))?.[1]
/** Un mot est une couleur, ou plusieurs collées : « noir/blanc » */
const isColor = (t: string) => { const l = word(t).split(/[/&+-]/).filter(Boolean); return l.length > 0 && l.every(tint) }
const NUANCE = /^(claire?s?|foncee?s?|ciel|nuit|roi|pastel|chinee?s?|sapin|bouteille|d['’]eau|canard|petrole|electrique|delavee?s?|casse|fluo)$/
const BEFORE = /^(dark|light)$/
/** Noms propres qui contiennent une couleur : on n'y touche pas */
const NAMES = /\b(red (bull|wings?|sox|devils)|blue (note|lock|jays)|black (clover|panther|sabbath)|green day|pink floyd|white sox|off[ -]white|gold fields|golden goose)\b/i

export interface WearParts { name: string; color: string }
/** « Hoodie gris chiné » → Hoodie + gris chiné ; « Jordan 1 Chicago » → rien à séparer */
export function splitColor(full: string): WearParts {
  const t = full.trim().split(/\s+/), none = { name: full.trim(), color: '' }
  const own = NAMES.exec(full)?.[0].toLowerCase().split(/\s+/) ?? []
  const color = (i: number) => i >= 0 && i < t.length && isColor(t[i]) && !own.includes(word(t[i]))
  const first = t.findIndex((_, i) => color(i))
  if (first < 0) return none
  let from = first, to = first
  if (from > 0 && BEFORE.test(word(t[from - 1]))) from--
  for (;;) {
    if (t[to + 1] && (color(to + 1) || NUANCE.test(word(t[to + 1])))) to++
    else if (t[to + 1] && /^(et|and|\/|&|\+|-)$/.test(word(t[to + 1]) || t[to + 1]) && color(to + 2)) to += 2
    else break
  }
  const name = [...t.slice(0, from), ...t.slice(to + 1)].join(' ').replace(/\s*[-–:,(]+\s*$/, '').trim()
  return name ? { name, color: t.slice(from, to + 1).join(' ').replace(/[(),.]/g, '').toLowerCase() } : none
}
/** Vêtement et couleur d'une pièce : ce qui est noté à part, sinon deviné dans le nom */
export const wearParts = (w: Pick<Wear, 'name' | 'color'>): WearParts => (w.color === undefined ? splitColor(w.name) : { name: w.name, color: w.color })
export const wearName = (w: Pick<Wear, 'name' | 'color'>) => [w.name, w.color].filter(Boolean).join(' ')
export const countOf = (w: Pick<Wear, 'count'>) => w.count ?? 1

/** Teintes d'une couleur écrite : une, deux (« noir/blanc »), ou aucune si elle est inconnue (« Chicago ») */
export function tints(color: string): string[] {
  const c = plain(color)
  if (/marine|navy|nuit/.test(c)) return ['#22305c']
  if (/ciel|bleu clair|light blue/.test(c)) return ['#8fc6f2']
  if (/sapin|bouteille|vert fonce/.test(c)) return ['#1e5b3a']
  if (/gris fonce|dark gr/.test(c)) return ['#54575d']
  if (/gris clair|light gr/.test(c)) return ['#cfd2d6']
  const l = c.split(/[\s/&+-]+/).map(tint).filter((x) => !!x) as string[]
  return l.includes(MULTI) ? ['#f3cf2f', '#d42a32'] : l.slice(0, 2)
}
/** Pastille : une teinte, ou deux en diagonale ; rien si la couleur est inconnue */
export function swatch(color: string): string | undefined {
  if (/multicolore/.test(plain(color))) return MULTI
  const l = tints(color)
  return l.length > 1 ? `linear-gradient(135deg, ${l[0]} 50%, ${l[1]} 50%)` : l[0]
}

/** Même vêtement malgré un tiret, un accent ou un « s » : « T-shirt », « tshirts » */
const key = (name: string) => plain(name).split(/[^a-z0-9]+/).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).join('')
const byName = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })

export interface WearGroup { key: string; name: string; total: number; items: { w: Wear; color: string }[] }
/** Rangé par nom de vêtement ; les couleurs d'un même vêtement ensemble, en ordre alphabétique */
export function groupWears(list: Wear[]): WearGroup[] {
  const groups = new Map<string, WearGroup>()
  for (const w of list) {
    const { name, color } = wearParts(w), k = key(name) || w.id
    const g = groups.get(k) ?? { key: k, name, total: 0, items: [] }
    g.total += countOf(w)
    g.items.push({ w, color })
    groups.set(k, g)
  }
  for (const g of groups.values()) g.items.sort((a, b) => byName(a.color, b.color) || byName(a.w.brand ?? '', b.w.brand ?? ''))
  return [...groups.values()].sort((a, b) => byName(a.name, b.name))
}

const parts = (s: string) => s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)
/** Ajout : « Samba, Dunk Low x2 » fait 2 fiches, et « Hoodie » en « gris, noir » aussi */
export function expandWears(names: string, colors: string, count = 1): { name: string; color: string; count?: number }[] {
  const cs = parts(colors)
  return parts(names).flatMap((raw) => {
    const m = /^(.+?)\s+[x×]\s?(\d{1,2})$/i.exec(raw), n = m ? Number(m[2]) : count, text = m ? m[1] : raw
    const list = cs.length ? cs.map((color) => ({ name: text, color })) : [splitColor(text)]
    return list.map((x) => ({ ...x, name: x.name.charAt(0).toUpperCase() + x.name.slice(1), ...(n > 1 ? { count: n } : {}) }))
  })
}

// --- Tenue du jour ---------------------------------------------------------

const WARM = /hoodie|pull|sweat|col roule|laine|doudoune|manteau|parka|polaire|flanelle|velours|bonnet|echarpe|gants?\b|boots|bottine|cachemire/
const LIGHT = /t-?shirt|\btee\b|debardeur|short|polo|\blin\b|chemisette|sandale|claquette|maillot|espadrille/
export const warmth = (w: Pick<Wear, 'name'>): 'chaud' | 'leger' | undefined => { const n = plain(w.name); return LIGHT.test(n) && !WARM.test(n) ? 'leger' : WARM.test(n) ? 'chaud' : undefined }
/** Une cravate ou un nœud papillon se porte avec une chemise, jamais avec un t-shirt ou un short */
const TIE = /cravate|papillon/, SHIRT = /\bchemises?\b/, SHORTS = /short|bermuda|maillot/
const PALE = /blanc|white|beige|creme|ecru|ivoire|sable/

export interface OutfitDay { max?: number; rain?: boolean }
/**
 * Une pièce par famille, selon la température et ce qui n'a pas été mis depuis longtemps. Ce qui a été porté
 * hier est évité (sauf plusieurs exemplaires). Une cravate attend une chemise. `turn` : 0 = la meilleure tenue, puis les suivantes.
 */
export function outfit(wears: Wear[], log: Log, day: string, o: OutfitDay = {}, turn = 0): { w: Wear; why: string }[] {
  const season = seasonOf(day), max = o.max ?? { Hiver: 7, Printemps: 16, Été: 26, Automne: 15 }[season]
  const cold = max <= 14, hot = max >= 23
  const started = Object.keys(log).length > 0
  const pick = (kind: WearKind, fits: (w: Wear) => boolean = () => true): { w: Wear; why: string }[] => {
    if (kind === 'veste' && max >= 20 && !o.rain) return []
    const ranked = wears.filter((w) => w.kind === kind && fits(w)).map((w) => {
      const worn = lastWorn(log, w.id), ago = worn ? daysBetween(worn, day) : undefined, warm = warmth(w)
      const wrong = (hot && warm === 'chaud') || (cold && warm === 'leger')
      const wet = !!o.rain && kind === 'sneakers' && PALE.test(plain(wearParts(w).color))
      // Un t-shirt sous une veste passe en hiver ; un short, non
      const score = (wrong ? (cold && kind === 'haut' ? -5 : -9) : 0) + ((cold && warm === 'chaud') || (hot && warm === 'leger') ? 3 : 0) + (wet ? -6 : 0) + Math.min(ago ?? 25, 30) / 10 - (ago !== undefined && ago <= 1 && countOf(w) === 1 ? 6 : 0)
      const why = ago === undefined ? (started ? 'jamais mis' : '') : ago > 6 ? `pas mis depuis ${ago} jours` : (cold && warm === 'chaud') ? 'bien chaud' : (hot && warm === 'leger') ? 'léger' : ''
      return { w, why, score, wrong }
    }).filter((x) => kind !== 'accessoire' || !x.wrong).sort((a, b) => b.score - a.score || byName(wearName(a.w), wearName(b.w)))
    // Assez de choix : on ne descend pas jusqu'à ce qui ne va pas aujourd'hui
    const good = ranked.filter((x) => x.score > -2), from = good.length ? good : ranked.slice(0, 1)
    return from.length ? [from[turn % from.length]] : []
  }
  const look = (['veste', 'haut', 'bas', 'sneakers'] as const).flatMap((k) => pick(k)), has = (kind: WearKind, re: RegExp) => look.some(({ w }) => w.kind === kind && re.test(plain(w.name)))
  const dressy = has('haut', SHIRT) && !has('bas', SHORTS)
  return [...look, ...pick('accessoire', (w) => dressy || !TIE.test(plain(w.name)))].map(({ w, why }) => ({ w, why }))
}
