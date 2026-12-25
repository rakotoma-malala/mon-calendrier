// Le grand dessin de chaque section du Garage : trois tons seulement, l'encre de l'affiche, la même en transparence, et la couleur du fond.
import type { SectionId } from '../types'
import { box, circle, type Drawing, type Shape } from './drawing'

const INK = 'currentColor', BG = 'var(--c)'
const a = (d: string): Shape => ({ d, fill: INK }), b = (d: string, o = 0.45): Shape => ({ d, fill: INK, o }), c = (d: string): Shape => ({ d, fill: BG })
const l = (d: string, stroke = 5, fill = INK, o = 1): Shape => ({ d, fill, stroke, o })
const around = (n: number, f: (t: number) => string) => Array.from({ length: n }, (_, i) => f((i * 2 * Math.PI) / n - Math.PI / 2)).join('')
const at = (t: number, r: number, cx = 48, cy = 48) => `${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r).toFixed(1)}`

const ART: Record<SectionId, Shape[]> = {
  foot: [
    a(circle(48, 48, 41)), c(`${around(5, (t) => at(t, 15) + 'L').replace(/^/, 'M').replace(/L$/, 'Z')}`),
    l(around(5, (t) => `M${at(t, 15)}L${at(t, 28)}`), 3.4, BG),
    { d: around(5, (t) => `M${at(t, 28)}L${at(t + 0.36, 35)}L${at(t + 0.26, 46)}L${at(t - 0.26, 46)}L${at(t - 0.36, 35)}Z`), fill: BG, clip: circle(48, 48, 41) },
  ],
  esport: [
    a('M26 28H70C84 28 92 46 93 64C94 76 84 80 76 72L67 62H29L20 72C12 80 2 76 3 64C4 46 12 28 26 28Z'),
    c(box(20, 42, 18, 5.500, 1.500)), c(box(26.250, 35.750, 5.500, 18, 1.500)), c(circle(64, 50, 4)), c(circle(73, 41, 4)), l('M48 28C48 18 60 20 60 10', 4.500, INK, 0.5),
  ],
  moto: [
    a('M8 60C6 30 26 12 52 12C74 12 90 28 90 52V64C90 69 87 72 82 72H70L64 82C62 85 59 86 56 86H22C14 86 9 76 8 60Z'),
    c('M46 34C62 32 78 34 90 42V60H60C50 60 42 50 46 34Z'), b('M52 40C64 38 76 40 86 46V54H62C56 54 50 48 52 40Z', 0.5), l('M14 44C16 30 28 20 42 18', 4.500, BG), c('M26 72H60L56 79H27Z'),
  ],
  medias: [
    l('M34 8L48 24L64 6', 5), a(box(6, 24, 84, 58, 11)), c(box(14, 32, 56, 42, 6)), a('M34 42V64L54 53Z'), c(circle(80, 42, 3.6)), c(circle(80, 54, 3.6)), b(box(20, 84, 12, 6, 2), 0.7), b(box(64, 84, 12, 6, 2), 0.7),
  ],
  jeux: [
    a(circle(38, 22, 16)), l('M38 36V62', 8), a('M14 60H82C87 60 90 64 90 68V82C90 87 87 90 82 90H14C9 90 6 87 6 82V68C6 64 9 60 14 60Z'), c(circle(66, 72, 5)), c(circle(79, 72, 5)), c(box(16, 74, 26, 5, 2.500)), b('M24 60C24 52 52 52 52 60Z', 0.55), { d: circle(32, 17, 4.5), fill: BG, o: 0.55 },
  ],
  parfum: [
    a(box(36, 6, 24, 18, 4)), b(box(41, 24, 14, 9), 0.65), a('M18 48C18 38 28 35 36 32H60C68 35 78 38 78 48V80C78 87 74 91 67 91H29C22 91 18 87 18 80Z'), c('M25 50C25 43 32 41 38 39H58C64 41 71 43 71 50V78C71 82 69 84 65 84H31C27 84 25 82 25 78Z'), b('M25 58C36 52 48 64 71 55V78C71 82 69 84 65 84H31C27 84 25 82 25 78Z', 0.6), a(box(37, 58, 22, 16, 2)),
  ],
  style: [
    a('M4 66V38C4 27 6 19 11 16C16 13 20 17 24 22C30 29 40 28 46 20C49 16 54 15 58 18L78 36C85 41 91 44 93 52C94 57 94 62 94 66Z'), a('M3 70H95V76C95 81 91 84 86 84H12C6 84 3 81 3 76Z'), l('M50 28L58 20M57 34L65 26M64 40L72 32', 3.4, BG), c('M22 66C30 50 46 44 66 48L58 66Z'),
  ],
  lego: [
    b(box(12, 14, 18, 12, 3), 0.7), b(box(39, 14, 18, 12, 3), 0.7), b(box(66, 14, 18, 12, 3), 0.7), a(box(4, 24, 88, 30, 4)), b(box(4, 58, 42, 30, 4), 0.55), a(box(50, 58, 42, 30, 4)), c(circle(71, 73, 6)), l('M12 32H84', 3, BG, 0.35),
  ],
  budget: [
    b(circle(60, 60, 31), 0.45), a(circle(38, 38, 34)), l(circle(38, 38, 27), 2.6, BG, 0.6), l('M50 27C46 23 41 22 37 23C29 25 26 32 26 38S29 51 37 53C41 54 46 53 50 49M20 34H42M20 42H40', 4.8, BG),
  ],
  sorties: [
    l('M66 58C62 70 70 78 60 92', 3, INK, 0.6), l('M34 66C38 76 30 82 38 92', 3), b(circle(66, 32, 22, 26), 0.5), b('M61 57H71L66 50Z', 0.5), a(circle(34, 38, 25, 29)), a('M28 71H40L34 62Z'), l('M20 34C21 26 25 21 31 19', 4.500, BG),
  ],
  travail: [
    l('M34 26V18C34 14 36 12 40 12H56C60 12 62 14 62 18V26', 6), a(box(4, 26, 88, 60, 9)), l('M4 50C24 60 72 60 92 50', 4, BG), c(box(40, 49, 16, 13, 3)),
  ],
  courses: [
    l('M30 40L44 12M66 40L52 12', 6), a('M6 38H90L82 80C81 86 77 89 72 89H24C19 89 15 86 14 80Z'), l('M32 52L35 76M48 52V76M64 52L61 76', 5, BG),
  ],
  pense: [
    b('M22 10H88V72L70 90H22Z', 0.45), a('M8 6H76V60L56 82H8Z'), b('M76 60L56 82V60Z', 0.6), l('M19 24L24 29L32 19M19 44L24 49L32 39', 4.500, BG), l('M42 25H64M42 45H60', 4.500, BG),
  ],
  lieux: [
    a('M46 4C67 4 82 19 82 39C82 62 58 76 46 92C34 76 10 62 10 39C10 19 25 4 46 4Z'), c(circle(46, 39, 25)), l('M37 25V33C37 39 45 39 45 33V25M41 25V54', 3.6), l('M56 54V25C51 27 50 36 51 42H56', 3.6),
  ],
}
export const enseigne = (id: SectionId): Drawing => ({ w: 96, h: 96, shapes: ART[id] })
