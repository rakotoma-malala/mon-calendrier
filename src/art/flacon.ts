// Un parfum en flacon : la forme vient de la maison et du format, la couleur du jus de ses notes, le niveau de ce qu'il reste.
import type { Perfume } from '../types'
import { mix } from '../color'
import { FAMILIES, familyOf, notesOf, type Family } from '../perfumes/profile'
import { sizeGroup } from '../perfumes/size'
import { box, circle, type Drawing, type Shape } from './drawing'
import type { ObjectId } from '../decor/meshes'

type Form = 'cylindre' | 'carre' | 'dome' | 'ovale' | 'epaule' | 'fiole' | 'tube'
interface Look { form: Form; cap: string; mark?: string; /** Le même en chrome, dans le décor */ chrome?: ObjectId }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Maisons de la collection : forme et bouchon qui les évoquent, sans copier leur logo */
const HOUSES: [RegExp, Look][] = [
  [/louis vuitton/, { form: 'cylindre', cap: '#c9ccd3', mark: 'LV', chrome: 'fl_lv' }],
  [/kurkdjian|\bmfk\b/, { form: 'carre', cap: '#b9bdc7', mark: 'MFK', chrome: 'fl_mfk' }],
  [/byredo/, { form: 'dome', cap: '#1a1c22' }],
  [/diptyque/, { form: 'ovale', cap: '#1a1c22' }],
  [/ex nihilo/, { form: 'epaule', cap: '#d9b36a', mark: 'EN', chrome: 'fl_rect' }],
  [/essential parfum/, { form: 'cylindre', cap: '#c49a6c', mark: 'EP', chrome: 'fl_tube' }],
  [/goldfield/, { form: 'carre', cap: '#d9b36a', mark: 'GB', chrome: 'fl_dome' }],
]
const FORMS: Form[] = ['carre', 'epaule', 'cylindre', 'fiole', 'ovale']
const CAPS = ['#1a1c22', '#d9b36a', '#c9ccd3', '#c49a6c']
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
const initials = (brand: string) => { const w = plain(brand).split(/[^a-z0-9]+/).filter((x) => x && !/^(de|la|le|les|by|et|and|parfums?|paris|maison)$/.test(x)); return (w.length > 1 ? w.slice(0, 2).map((x) => x[0]).join('') : (w[0] ?? '').slice(0, 1)).toUpperCase() }
const lookOf = (brand: string): Look => HOUSES.find(([re]) => re.test(plain(brand)))?.[1] ?? { form: FORMS[hash(plain(brand)) % FORMS.length], cap: CAPS[hash(plain(brand) + 'x') % CAPS.length] }

/** Flacon en chrome d'une maison : le sien, sinon celui de sa forme */
const CHROME: Record<Form, ObjectId> = { cylindre: 'fl_lv', carre: 'fl_mfk', dome: 'fl_dome', ovale: 'fl_oval', epaule: 'fl_rect', fiole: 'fl_dome', tube: 'fl_tube' }
export const bottleOf = (brand: string): ObjectId => { const l = lookOf(brand); return l.chrome ?? CHROME[l.form] }

/** Les deux familles de notes qui dominent ; sans notes, un jus clair */
export function juice(p: { notes: Perfume['notes'] }): [string, string] {
  const count = new Map<Family, number>()
  for (const n of notesOf(p)) { const f = familyOf(n); count.set(f, (count.get(f) ?? 0) + 1) }
  const [a, b] = [...count].sort((x, y) => y[1] - x[1]).map(([f]) => FAMILIES[f].color)
  return a ? [a, b ?? mix(a, '#ffffff', 0.35)] : ['#d8c9a8', '#efe6d0']
}

/** Corps (extérieur, intérieur), col et bouchon ; largeur 64, posé sur y = 92 */
const BODY: Record<Form, { out: string; inn: string; top: number; neck?: string; cap: string }> = {
  cylindre: { out: 'M13 44C13 36 20 34 26 33H38C44 34 51 36 51 44V84C51 90 47 92 42 92H22C17 92 13 90 13 84Z', inn: 'M17 46C17 40 22 38 27 37H37C42 38 47 40 47 46V83C47 87 44 88 41 88H23C20 88 17 87 17 83Z', top: 37, neck: box(26, 27, 12, 8), cap: box(22, 10, 20, 19, 4) },
  carre: { out: box(10, 34, 44, 58, 5), inn: box(14, 38, 36, 50, 3), top: 38, neck: box(26, 27, 12, 8), cap: box(18, 9, 28, 20, 2.5) },
  dome: { out: box(12, 36, 40, 56, 9), inn: box(16, 40, 32, 48, 6), top: 40, neck: box(26, 31, 12, 6), cap: 'M15 33C15 18 23 11 32 11S49 18 49 33Z' },
  ovale: { out: circle(32, 62, 26, 30), inn: circle(32, 62, 22, 26), top: 36, neck: box(27, 25, 10, 9), cap: box(23, 10, 18, 18, 3) },
  epaule: { out: 'M10 86V54C10 43 24 44 25 34H39C40 44 54 43 54 54V86C54 90 52 92 48 92H16C12 92 10 90 10 86Z', inn: 'M14 85V55C14 47 27 47 29 38H35C37 47 50 47 50 55V85C50 87 49 88 47 88H17C15 88 14 87 14 85Z', top: 38, neck: box(26, 28, 12, 7), cap: box(23, 6, 18, 24, 2) },
  fiole: { out: 'M20 38H44L54 82C55 88 52 92 46 92H18C12 92 9 88 10 82Z', inn: 'M23.500 42H40.500L49.500 82C50 86 49 88 45 88H19C15 88 14 86 14.500 82Z', top: 42, neck: box(25, 30, 14, 9), cap: circle(32, 20, 12) },
  tube: { out: box(24, 38, 16, 54, 6), inn: box(27, 41, 10, 48, 4), top: 41, cap: box(24.500, 18, 15, 22, 3) },
}
/** Taille sur l'étagère */
const SCALE = { grand: 1, inconnu: 0.94, petit: 0.86, mini: 0.7, echantillon: 0.78 } as const

export interface Bottle extends Drawing { /** Largeur sur l'étagère, de 0 à 1 */ scale: number }
export function flacon(p: Pick<Perfume, 'name' | 'brand' | 'notes' | 'size'>, left = 0.86): Bottle {
  const size = sizeGroup(p.size), look = lookOf(p.brand), form = size === 'echantillon' ? 'tube' : look.form, b = BODY[form], [a, z] = juice(p)
  const y = 88 - (88 - b.top) * Math.min(1, Math.max(0.05, left * 0.96)), mark = look.mark ?? initials(p.brand)
  const shapes: Shape[] = [
    { d: b.out, fill: '#ffffff', o: 0.3 },
    { d: box(0, y, 64, 92 - y), fill: a, clip: b.inn },
    // Deuxième famille de notes : une ombre de jus dans le bas, jamais au-dessus du niveau
    { d: `M64 ${Math.max(y, 48)}V92H0V${Math.max(y, 88)}C24 86 46 ${Math.max(y, 72)} 64 ${Math.max(y, 48)}Z`, fill: z, o: 0.75, clip: b.inn },
    { d: box(0, y - 0.6, 64, 1.6), fill: '#ffffff', o: 0.6, clip: b.inn },
    { d: b.out, fill: '#ffffff', o: 0.5, stroke: 1.2 },
    ...(b.neck ? [{ d: b.neck, fill: '#d9dce4' }] : []),
    { d: b.cap, fill: look.cap },
    { d: box(form === 'tube' ? 26 : 21, 0, 3.5, 32), fill: '#ffffff', o: 0.35, clip: b.cap },
    { d: b.cap, fill: '#ffffff', o: 0.3, stroke: 0.8 },
    ...(form === 'tube' ? [] : [
      { d: form === 'ovale' ? circle(32, 64, 12.5, 14.5) : box(21, 54, 22, 20, 2), fill: '#fffaf0', o: 0.94 },
      { t: mark, x: 32, y: form === 'ovale' ? 68 : 67.5, px: mark.length > 2 ? 8 : mark.length > 1 ? 10 : 13, fill: '#1a1c22' },
    ]),
    { d: form === 'tube' ? box(28.500, 44, 2, 38, 1) : 'M18 48C18 46 20 46 20 48V80C20 82 18 82 18 80Z', fill: '#ffffff', o: 0.55, clip: b.inn },
  ]
  return { w: 64, h: 92, scale: SCALE[size], shapes }
}
