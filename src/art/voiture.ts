// La monoplace n° 17, aux couleurs de la livrée choisie.
import type { Livery } from '../livery'
import { mix } from '../color'
import { box, circle, type Drawing, type Shape } from './drawing'

const BODY = 'M44 60C70 56 92 46 112 33L122 25C127 20 137 20 140 26L145 39C150 45 158 47 168 47L190 45C226 50 272 60 332 76C338 78 338 84 331 85L262 87H96L52 78Z'
const wheel = (cx: number, r: number, rim: string): Shape[] => {
  const cy = 98 - r
  return [{ d: circle(cx, cy, r), fill: '#15171d' }, { d: circle(cx, cy, r), fill: '#ffffff', o: 0.16, stroke: 1.4 }, { d: circle(cx, cy, r * 0.8), fill: rim, stroke: 2 }, { d: circle(cx, cy, r * 0.56), fill: '#353945' }, { d: circle(cx, cy, r * 0.17), fill: rim },
    ...[0, 72, 144, 216, 288].map((a) => { const t = (a * Math.PI) / 180, p = (k: number) => `${(cx + Math.cos(t) * r * k).toFixed(1)} ${(cy + Math.sin(t) * r * k).toFixed(1)}`; return { d: `M${p(0.2)}L${p(0.5)}`, fill: '#8a90a0', stroke: 2 } })]
}

export function voiture({ body, trim, line }: Livery): Drawing {
  const shade = mix(body, '#0b0d14', 0.46), light = mix(body, '#ffffff', 0.35)
  return { w: 370, h: 104, shapes: [
    // Aileron arrière et fond plat
    { d: 'M30 34H40L54 68H42Z', fill: trim }, { d: 'M14 20C30 16 46 16 60 20V30C46 27 30 27 14 31Z', fill: body }, { d: box(12, 16, 7, 34, 2), fill: trim }, { d: box(56, 17, 6, 36, 2), fill: trim },
    { d: 'M60 86H306L300 94H70Z', fill: '#15171d' },
    // Roues du fond, à peine visibles
    { d: circle(96, 74, 22), fill: '#0d0f14' }, { d: circle(282, 77, 20), fill: '#0d0f14' },
    { d: BODY, fill: body },
    // Ponton, prise d'air, dessous du museau
    { d: 'M112 88C112 70 126 58 150 57C182 56 206 64 214 88Z', fill: shade, clip: BODY }, { d: 'M118 68C124 62 134 60 140 60L136 74H116Z', fill: '#0d0f14' },
    { d: 'M210 87C246 80 290 78 336 80V90H210Z', fill: trim, clip: BODY },
    // Filets
    { d: 'M46 66C84 60 104 48 126 34M146 52C200 50 262 64 330 80', fill: line, stroke: 3.2, clip: BODY }, { d: 'M112 33L122 25C127 20 137 20 140 26L142 31H116Z', fill: trim },
    { d: 'M46 60C72 56 94 46 114 32M190 46C226 51 272 61 330 77', fill: light, o: 0.8, stroke: 1.4 },
    // Casque, halo, volant
    { d: circle(163, 41, 9.5), fill: line }, { d: 'M162 37H172.500C173 41 172 43 171 44H162Z', fill: '#15171d' }, { d: 'M150 47C158 50 176 50 190 45L188 52H150Z', fill: body },
    { d: 'M144 36C156 25 176 25 186 34L194 46', fill: '#23262f', stroke: 4 }, { d: 'M145 35C157 25 175 25 185 33', fill: '#ffffff', o: 0.3, stroke: 1.2 },
    // Aileron avant
    { d: 'M306 90H354C360 90 360 84 354 82L330 78V84H306Z', fill: body }, { d: 'M348 68C354 68 358 72 358 78V92H346Z', fill: trim }, { d: 'M310 93H350', fill: line, stroke: 2.4 },
    { t: '17', x: 185, y: 81, px: 23, fill: '#ffffff' },
    ...wheel(74, 25, line), ...wheel(292, 23, line),
  ] }
}
