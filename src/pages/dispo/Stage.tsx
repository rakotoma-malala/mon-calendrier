// Salle de concert (mode VIP, mot « PLK ») : projecteurs, foule de dos, téléphones levés.
// Les projecteurs cherchent la scène une fois, puis s'arrêtent : rien ne bouge au repos.
import type { CSSProperties } from 'react'
import type { Show } from '../../fun'

const W = 360, H = 104

/** Foule dessinée une fois pour toutes : toujours la même (tirage à graine fixe) */
function crowd() {
  let seed = 17
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const n = (v: number) => v.toFixed(1)
  /** Une rangée ; une personne sur `every` lève le bras, une sur deux de celles-là tient un téléphone (réparti, jamais en tas) */
  const row = (step: number, top: number, r: number, every: number) => {
    let bodies = '', arms = '', k = 0
    const phones: { x: number; y: number; tilt: number }[] = []
    for (let x = -step / 2; x < W + step; x += step * (0.8 + rnd() * 0.4)) {
      const y = top + rnd() * r * 1.3, s = r * (0.9 + rnd() * 0.25), w = s * 2.1
      bodies += `M${n(x - s)} ${n(y)}a${n(s)} ${n(s * 1.15)} 0 1 1 ${n(s * 2)} 0a${n(s)} ${n(s * 1.15)} 0 1 1 ${n(-s * 2)} 0z`
      bodies += `M${n(x - w)} ${H}v${n(-(H - y - s * 2.3))}q0 ${n(-s * 1.2)} ${n(w)} ${n(-s * 1.2)}t${n(w)} ${n(s * 1.2)}V${H}z`
      if (k++ % every) continue
      const side = rnd() > 0.5 ? 1 : -1, hx = x + side * s * (1.2 + rnd() * 1.4), hy = y - s * (2.6 + rnd() * 2)
      arms += `M${n(x + side * w * 0.8)} ${n(y + s * 2.4)}Q${n(x + side * w * 1.25)} ${n(y)} ${n(hx)} ${n(hy)}`
      if ((k - 1) / every % 2 < 1) phones.push({ x: hx, y: hy - s * 0.5, tilt: -14 + rnd() * 28 })
    }
    return { bodies, arms, phones, r }
  }
  return [row(17, 50, 5.2, 2), row(27, 66, 8.2, 2)]
}
const [BACK, FRONT] = crowd()

/** Projecteurs : où ils sont accrochés (% de la largeur), où ils finissent (degrés), couleur */
const BEAMS = [[8, -24, 0], [29, 13, 1], [50, 0, 0], [71, -13, 1], [92, 24, 0]] as const

export function Stage() {
  return (
    <div className="stage" aria-hidden="true">
      {BEAMS.map(([x, r, red], i) => <i key={x} className={red ? 'beam red' : 'beam'} style={{ left: `${x}%`, '--r': `${r}deg`, '--from': `${(i % 2 ? -1 : 1) * 46}deg`, animationDelay: `${i * 90}ms` } as CSSProperties} />)}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <defs><radialGradient id="torche"><stop offset="0" stopColor="#fff" stopOpacity=".75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient></defs>
        {[BACK, FRONT].map((c, i) => (
          <g key={i} className={i ? 'front' : 'back'}>
            <path className="arms" d={c.arms} strokeWidth={c.r * 0.85} />
            <path d={c.bodies} />
            {c.phones.map((p, k) => (
              <g key={k} className="phone" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.tilt.toFixed(0)})`}>
                <circle r={c.r * 2.6} /><rect x={-c.r * 0.42} y={-c.r * 0.75} width={c.r * 0.84} height={c.r * 1.5} rx={c.r * 0.2} />
              </g>
            ))}
          </g>
        ))}
      </svg>
    </div>
  )
}

/** Un nom en tête d'affiche : la taille suit la longueur du nom */
export const headline = (text: string) => ({ '--n': Math.max(3, text.length) }) as CSSProperties

/** Extinction des lumières : tout l'écran devient la salle, trois secondes. Ne prend ni le doigt ni le clavier. */
export function LightsOut({ show, hidden }: { show: Show; /** Pixels de l'écran cachés en haut et en bas (clavier ouvert) */ hidden: { top: number; up: number } }) {
  return (
    <div className="lights-out" role="status" style={{ '--top': `${hidden.top}px`, '--up': `${hidden.up}px` } as CSSProperties}>
      <Stage />
      <p><b className="headline" style={headline(show.title)}>{show.title}</b><span>{show.sub}</span></p>
    </div>
  )
}
