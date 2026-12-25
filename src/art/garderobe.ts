// Une pièce de la garde-robe dessinée : la silhouette vient du nom (« Jordan 1 high », « hoodie », « jean »…), les couleurs de ce que tu as noté.
import type { Wear } from '../types'
import { luminance, mix } from '../color'
import { tints, wearParts } from '../wardrobe'
import { box, circle, type Drawing, type Shape } from './drawing'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Coloris connus par leur nom : dessus, empiècements */
const COLORWAYS: [RegExp, string, string][] = [
  [/chicago|lost (and|&) found/, '#d42a32', '#f4f4f2'], [/\bbred\b|\bbanned\b/, '#1b1c20', '#d42a32'], [/panda/, '#f4f4f2', '#1b1c20'], [/triple (black|noir)/, '#1b1c20', '#2b2d33'], [/triple (white|blanc)/, '#f4f4f2', '#e4e6ea'],
  [/university blue|\bunc\b/, '#8fc6f2', '#f4f4f2'], [/royal/, '#2351c5', '#1b1c20'], [/shadow/, '#1b1c20', '#8d9199'], [/mocha|travis/, '#5b4232', '#f0e8da'], [/pine green/, '#1e5b3a', '#1b1c20'], [/court purple/, '#5b3a97', '#1b1c20'],
  [/cool grey|gris/, '#a7abb3', '#f4f4f2'], [/triple s\b/, '#d9dade', '#8d9199'],
]
const NEUTRAL: [string, string] = ['#c6cad4', '#8f95a5']
export function colorsOf(w: Pick<Wear, 'name' | 'color'>): [string, string] {
  const { name, color } = wearParts(w), t = tints(color), known = COLORWAYS.find(([re]) => re.test(plain(`${name} ${color}`)))
  if (t.length > 1) return [t[0], t[1]]
  if (t.length === 1) return [t[0], luminance(t[0]) > 0.35 ? mix(t[0], '#141722', 0.16) : mix(t[0], '#ffffff', 0.22)]
  return known ? [known[1], known[2]] : NEUTRAL
}

type Form = 'basse' | 'haute' | 'running' | 'tee' | 'debardeur' | 'chemise' | 'pull' | 'cardigan' | 'hoodie' | 'veste' | 'pantalon' | 'short' | 'casquette' | 'bonnet' | 'sac' | 'lunettes' | 'montre' | 'cravate' | 'papillon' | 'ceinture' | 'echarpe' | 'chaussettes' | 'etiquette'
const FORMS: [RegExp, Form][] = [
  [/\bn(œ|oe)uds?\b|papillon/, 'papillon'], [/cravate/, 'cravate'], [/ceinture/, 'ceinture'], [/echarpe|foulard|\bcheche|\bchale/, 'echarpe'], [/chaussette|socquette/, 'chaussettes'],
  [/bonnet|beanie/, 'bonnet'], [/casquette|\bcap\b|bob\b|chapeau/, 'casquette'], [/lunette/, 'lunettes'], [/montre|watch|bracelet/, 'montre'], [/\bsac|sacoche|\bbag\b|tote|pochette|\bkeepall|speedy|neverfull/, 'sac'],
]
const SHOES: [RegExp, Form][] = [[/high|\bmid\b|haute|montante|jordan (1|4|3|5|11)(?!.*low)|boots|bottine|converse|chuck|timberland/, 'haute'], [/new balance|\bnb\b|asics|gel|salomon|runn|air max|\btn\b|vomero|pegasus|ultra|yeezy|balenciaga|triple s|990|2002|9060|1906|530|kayano|xt-?6|hoka|\bon\b/, 'running']]
const TOPS: [RegExp, Form][] = [[/debardeur|marcel|tank/, 'debardeur'], [/cardigan|gilet/, 'cardigan'], [/hoodie|capuche|zip/, 'hoodie'], [/chemise|surchemise|polo/, 'chemise'], [/pull|sweat|crew|col roule|maille|manches longues/, 'pull']]
export function formOf(w: Pick<Wear, 'name' | 'kind'>): Form {
  const n = plain(w.name), pick = (l: [RegExp, Form][]) => l.find(([re]) => re.test(n))?.[1]
  switch (w.kind) {
    case 'sneakers': return pick(SHOES) ?? 'basse'
    case 'veste': return 'veste'
    case 'pull': return /cardigan|gilet/.test(n) ? 'cardigan' : 'pull'
    case 'haut': return pick(TOPS) ?? 'tee'
    case 'bas': return /short|bermuda|maillot/.test(n) ? 'short' : 'pantalon'
    default: return pick(FORMS) ?? 'etiquette' // pas reconnu : une étiquette, jamais un objet qui n'est pas le bon
  }
}

/** Contour clair et foncé à la fois : une paire noire se voit sur fond noir, une blanche sur fond blanc */
const rim = (d: string): Shape[] => [{ d, fill: '#8e94a6', stroke: 1.6, o: 0.9 }]
const line = (d: string, c = '#141722', o = 0.32, stroke = 1.6): Shape => ({ d, fill: c, o, stroke })

function shoe(form: 'basse' | 'haute' | 'running', a: string, b: string): Drawing {
  const h = form === 'haute' ? 86 : 66, y = h - 66, lace = luminance(a) > 0.4 ? '#141722' : '#ffffff'
  const up = (n: number) => n + y
  const upper = form === 'haute'
    ? `M8 ${up(54)}V26C8 14 9 7 13 5C22 2 34 2 41 5C45 7 46 12 48 17L58 ${up(16)}L74 ${up(31)}C82 ${up(35)} 93 ${up(35)} 102 ${up(38)}C110 ${up(41)} 114 ${up(46)} 114 ${up(54)}Z`
    : form === 'running'
      ? `M7 ${up(50)}C5 38 6 24 11 14C13 9 18 8 22 13C27 20 36 20 42 13C45 9 50 9 53 12L75 29C84 35 95 34 104 37C111 40 115 45 115 52Z`
      : `M8 54V30C8 21 9 15 13 12C17 9 20 12 23 16C27 21 35 21 41 14C44 10 48 10 51 12L74 30C82 35 93 34 102 38C110 41 114 46 114 54Z`
  const sole = form === 'running' ? `M4 ${up(48)}C20 ${up(53)} 40 ${up(45)} 60 ${up(50)}S96 ${up(52)} 117 ${up(49)}V${up(54)}C117 ${up(61)} 111 ${up(64)} 103 ${up(64)}L74 ${up(61)}L30 ${up(65)}H15C7 ${up(65)} 3 ${up(60)} 4 ${up(48)}Z` : `M6 ${up(51)}H115V${up(56)}C115 ${up(62)} 111 ${up(65)} 104 ${up(65)}H15C9 ${up(65)} 6 ${up(62)} 6 ${up(57)}Z`
  return { w: 120, h, shapes: [
    { d: upper, fill: a },
    // Pointe, talon et empiècement du côté
    { d: `M86 ${up(56)}C86 ${up(45)} 93 ${up(37)} 104 ${up(38)}C111 ${up(41)} 116 ${up(46)} 116 ${up(56)}Z`, fill: b, clip: upper },
    { d: form === 'haute' ? `M6 ${up(56)}V20L20 14C17 40 20 ${up(40)} 28 ${up(56)}Z` : `M4 56V14L20 18C18 32 21 44 28 56Z`, fill: b, clip: upper },
    { d: form === 'running' ? `M32 ${up(52)}L52 ${up(26)}L60 ${up(33)}L46 ${up(52)}ZM54 ${up(52)}L68 ${up(33)}L77 ${up(38)}L67 ${up(52)}Z` : `M30 ${up(54)}C36 ${up(42)} 52 ${up(36)} 70 ${up(39)}L80 ${up(42)}L74 ${up(54)}Z`, fill: b, o: form === 'running' ? 1 : 0.85, clip: upper },
    ...[0, 1, 2, 3].map((i) => line(form === 'haute' ? `M${46 + i * 7} ${10 + i * 13}l-9 5` : `M${50 + i * 7} ${up(14 + i * 5.5)}l-7 7`, lace, 0.75, 2.4)),
    ...(form === 'haute' ? [line('M12 15H42', lace, 0.35, 1.6)] : []),
    ...rim(upper),
    { d: sole, fill: '#f6f5f0' }, { d: `M6 ${up(60)}H115V${up(66)}H6Z`, fill: form === 'running' ? b : '#d8d6cd', clip: sole }, ...rim(sole),
  ] }
}

const TORSO = 'M33 15L43 11C45 17 55 17 57 11L67 15C78 18 83 26 85 40L92 82L79 86L73 54V92H27V54L21 86L8 82L15 40C17 26 22 18 33 15Z'
const SOCK = 'M29 10H49V54C49 60 46 64 42 67L25 81C18 86 8 83 7 75C6 70 8 67 12 64L25 53C28 51 29 49 29 45Z', SOCK2 = 'M66 10H86V54C86 60 83 64 79 67L62 81C55 86 45 83 44 75C43 70 45 67 49 64L62 53C65 51 66 49 66 45Z'
const LOOP = 'M26 22C26 8 74 8 74 22C74 34 64 40 50 40S26 34 26 22Z'
const SHAPES: Record<Exclude<Form, 'basse' | 'haute' | 'running'>, { d: string; more: (a: string, b: string, dark: string) => Shape[] }> = {
  tee: { d: 'M31 14L42 10C44 18 56 18 58 10L69 14L93 33L81 48L74 42V91H26V42L19 48L7 33Z', more: (_, b, k) => [line('M42 10C44 19 56 19 58 10', b, 1, 3), line('M26 42L28 34M74 42L72 34', k)] },
  chemise: { d: TORSO, more: (_, b, k) => [{ d: 'M43 11L50 22L40 27L36 14ZM57 11L50 22L60 27L64 14Z', fill: b }, line('M50 22V92', k), ...[34, 48, 62, 76].map((y) => ({ d: circle(50, y, 1.5), fill: k, o: 0.6 }))] },
  pull: { d: TORSO, more: (_, b, k) => [line('M43 11C45 19 55 19 57 11', b, 1, 3.5), { d: box(27, 86, 46, 6), fill: b }, { d: 'M8 78L21 82V88L6 84ZM92 78L79 82V88L94 84Z', fill: b, clip: TORSO }, line('M27 54V42M73 54V42', k)] },
  debardeur: { d: 'M34 10H41C42 28 58 28 59 10H66C66 24 69 34 76 40V91H24V40C31 34 34 24 34 10Z', more: (_, b) => [line('M41 10C42 28 58 28 59 10', b, 1, 3), line('M34 10C34 24 31 34 24 40M66 10C66 24 69 34 76 40', b, 1, 3), { d: box(24, 86, 52, 5), fill: b }] },
  cardigan: { d: TORSO, more: (_, b, k) => [{ d: 'M43 11C45 13 55 13 57 11L50 46Z', fill: k, o: 0.4 }, line('M43 11L50 46L57 11M50 46V92', b, 1, 4), ...[52, 63, 74, 85].map((y) => ({ d: circle(50, y, 1.7), fill: k, o: 0.75 })), line('M33 70H43M57 70H67', k, 0.5, 2.2), { d: box(27, 87, 46, 5), fill: b, o: 0.7 }, { d: 'M8 78L21 82V88L6 84ZM92 78L79 82V88L94 84Z', fill: b, clip: TORSO }, line('M27 54V42M73 54V42', k)] },
  hoodie: { d: TORSO, more: (_, b, k) => [{ d: 'M32 17C34 5 66 5 68 17C64 26 56 30 50 30S36 26 32 17Z', fill: b }, { d: 'M40 17C42 11 58 11 60 17C57 22 54 24 50 24S43 22 40 17Z', fill: k, o: 0.35 }, line('M46 27V42M54 27V42', '#ffffff', 0.85, 1.8), line('M38 64H62L68 84H32Z', k), line('M27 54V42M73 54V42', k)] },
  veste: { d: TORSO, more: (_, b, k) => [{ d: 'M39 11C44 8 56 8 61 11L58 23H42Z', fill: b }, line('M50 20V92', '#ffffff', 0.8, 2), line('M33 62L41 58M67 62L59 58', k, 0.5, 2.4), { d: box(27, 87, 46, 5), fill: b }, line('M27 54V42M73 54V42', k)] },
  pantalon: { d: 'M31 8H69L77 92H57L50 38L43 92H23Z', more: (_, b, k) => [{ d: 'M31 8H69L70 15H30Z', fill: b }, line('M50 15V38M34 18L30 28M66 18L70 28', k)] },
  short: { d: 'M28 24H72L82 74H55L50 52L45 74H18Z', more: (_, b, k) => [{ d: 'M28 24H72L73 32H27Z', fill: b }, line('M50 32V52', k), line('M46 30V40M54 30V40', '#ffffff', 0.8, 1.6)] },
  casquette: { d: 'M12 66C10 42 28 28 48 28C68 28 80 42 80 60L95 66C98 69 95 73 90 72C66 66 38 66 12 70Z', more: (_, b, k) => [{ d: 'M80 60L95 66C98 69 95 73 90 72C78 69 64 67.500 50 67L56 60Z', fill: b }, line('M48 28C40 40 38 52 38 66', k), { d: circle(48, 28, 2.6), fill: b }] },
  bonnet: { d: `M20 64C18 36 32 24 50 24S82 36 80 64Z${box(15, 60, 70, 20, 6)}${circle(50, 18, 9)}`, more: (_, b, k) => [{ d: `${box(15, 60, 70, 20, 6)}${circle(50, 18, 9)}`, fill: b }, ...[27, 38.5, 50, 61.5, 73].map((x) => line(`M${x} 64V76`, k)), line('M38 58C38 44 41 34 45 28M62 58C62 44 59 34 55 28', k)] },
  cravate: { d: 'M40 6H60L55 21H45ZM45 21H55L64 76L50 94L36 76Z', more: (_, b, k) => [{ d: 'M40 6H60L55 21H45Z', fill: b }, { d: 'M50 21H55L64 76L50 94Z', fill: b, o: 0.35 }, { d: 'M45 21H55L57 30L44 26Z', fill: k, o: 0.22 }, line('M45 21H55', k, 0.5, 2)] },
  papillon: { d: 'M50 44L20 27C14 24 10 27 10 33V67C10 73 14 76 20 73L50 56L80 73C86 76 90 73 90 67V33C90 27 86 24 80 27Z', more: (_, b, k) => [line('M42 47L24 40M42 53L24 60M58 47L76 40M58 53L76 60', k), { d: box(42, 40, 16, 20, 4), fill: b }, ...rim(box(42, 40, 16, 20, 4))] },
  ceinture: { d: box(4, 41, 92, 18, 5), more: (_, _b, k) => [line('M10 45H92M10 55H92', k, 0.22, 1.2), ...[62, 71, 80].map((x) => ({ d: circle(x, 50, 1.8), fill: k, o: 0.7 })), line(box(12, 35, 24, 30, 4), '#cfd2da', 1, 4.5), line('M14 50H38', '#cfd2da', 1, 3.5), ...rim(box(9.5, 32.5, 29, 35, 6))] },
  echarpe: { d: 'M39 26H55L50 86H30ZM52 26H66L76 74H58Z', more: (a, b, k) => [{ d: 'M32 74H51L50 86H30ZM56.300 63H73.700L76 74H58Z', fill: b }, line('M35 87V92M40 87V92M45 87V92M63 75V80M67 75V80M71 75V80', b, 1, 2.2), ...rim('M39 26H55L50 86H30ZM52 26H66L76 74H58Z'), { d: LOOP, fill: a }, line('M30 28C36 35 64 35 70 28M36 18C42 22 58 22 64 18', k), ...rim(LOOP)] },
  chaussettes: { d: SOCK + SOCK2, more: (_, b, k) => [{ d: `${box(29, 10, 20, 10)}${box(66, 10, 20, 10)}`, fill: b }, { d: 'M4 60H20L26 90H4Z', fill: b, clip: SOCK }, { d: 'M41 60H57L63 90H41Z', fill: b, clip: SOCK2 }, line('M49 52C44 50 40 47 38 43M86 52C81 50 77 47 75 43', k)] },
  etiquette: { d: 'M50 14L78 36V88C78 91 76 93 73 93H27C24 93 22 91 22 88V36Z', more: (_, b, k) => [{ d: 'M22 78H78V93H22Z', fill: b, clip: 'M50 14L78 36V88C78 91 76 93 73 93H27C24 93 22 91 22 88V36Z' }, { d: circle(50, 33, 5), fill: k, o: 0.55 }, line('M50 33C46 20 56 12 66 5', '#cfd2da', 1, 2.2), line('M34 54H66M34 63H56', k)] },
  sac: { d: 'M18 40H82L88 84C89 89 86 92 82 92H18C14 92 11 89 12 84Z', more: (_, b, k) => [line('M34 46V34C34 14 66 14 66 34V46', b, 1, 4), line('M15 58H85', k), { d: box(44, 54, 12, 9, 2), fill: b }] },
  lunettes: { d: `${circle(29, 54, 18)}${circle(71, 54, 18)}`, more: (_, b) => [line('M47 50C48 46 52 46 53 50M11 50L4 40M89 50L96 40', b, 1, 4), line('M20 48L28 42M62 48L70 42', '#ffffff', 0.7, 2.6)] },
  montre: { d: `${box(36, 8, 28, 84, 6)}`, more: (_, b, k) => [{ d: circle(50, 50, 22), fill: b }, { d: circle(50, 50, 17), fill: '#f6f5f0' }, line('M50 50V38M50 50L59 55', k, 1, 2.6), ...rim(circle(50, 50, 22))] },
}

export function piece(w: Pick<Wear, 'name' | 'color' | 'kind'>): Drawing {
  const form = formOf(w), [a, b] = colorsOf(w)
  if (form === 'basse' || form === 'haute' || form === 'running') return shoe(form, a, b)
  const s = SHAPES[form], dark = luminance(a) < 0.08 ? '#aab0c0' : '#141722'
  return { w: 100, h: 100, shapes: [{ d: s.d, fill: a }, ...s.more(a, b, dark), ...(form === 'echarpe' ? [] : rim(s.d))] }
}
