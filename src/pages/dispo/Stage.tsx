// Salle de concert (mode VIP, mot « PLK ») : projecteurs, foule de dos, téléphones levés.
// Les projecteurs cherchent la scène une fois, puis s'arrêtent : rien ne bouge au repos.
import type { CSSProperties } from 'react'
import type { Show } from '../../fun'

const W = 360, H = 104

interface Phone { x: number; y: number; tilt: number }

/** Foule dessinée une fois pour toutes : toujours la même (tirage à graine fixe) */
function crowd() {
  let seed = 17
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const n = (v: number) => v.toFixed(1)
  /** Une rangée ; une personne sur `every` lève le bras, une sur deux de celles-là tient un téléphone (réparti, jamais en tas). `up` et `more` : ceux qui ne se lèvent que quand le public chante */
  const row = (step: number, top: number, r: number, every: number) => {
    let bodies = '', arms = '', up = '', k = 0
    const phones: Phone[] = [], more: Phone[] = []
    for (let x = -step / 2; x < W + step; x += step * (0.8 + rnd() * 0.4)) {
      const y = top + rnd() * r * 1.3, s = r * (0.9 + rnd() * 0.25), w = s * 2.1
      bodies += `M${n(x - s)} ${n(y)}a${n(s)} ${n(s * 1.15)} 0 1 1 ${n(s * 2)} 0a${n(s)} ${n(s * 1.15)} 0 1 1 ${n(-s * 2)} 0z`
      bodies += `M${n(x - w)} ${H}v${n(-(H - y - s * 2.3))}q0 ${n(-s * 1.2)} ${n(w)} ${n(-s * 1.2)}t${n(w)} ${n(s * 1.2)}V${H}z`
      const quiet = k++ % every
      const side = rnd() > 0.5 ? 1 : -1, hx = x + side * s * (1.2 + rnd() * 1.4), hy = y - s * (2.6 + rnd() * 2)
      const arm = `M${n(x + side * w * 0.8)} ${n(y + s * 2.4)}Q${n(x + side * w * 1.25)} ${n(y)} ${n(hx)} ${n(hy)}`
      const phone = { x: hx, y: hy - s * 0.5, tilt: -14 + rnd() * 28 }
      if (quiet) { up += arm; more.push(phone); continue }
      arms += arm
      if ((k - 1) / every % 2 < 1) phones.push(phone)
    }
    return { bodies, arms, phones, up, more, r }
  }
  return [row(17, 50, 5.2, 2), row(27, 66, 8.2, 2)]
}
const [BACK, FRONT] = crowd()

/** Projecteurs : où ils sont accrochés (% de la largeur), où ils finissent (degrés), couleur */
const BEAMS = [[8, -24, 0], [29, 13, 1], [50, 0, 0], [71, -13, 1], [92, 24, 0]] as const

const Phones = ({ list, r }: { list: Phone[]; r: number }) => list.map((p, k) => (
  <g key={k} className="phone" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.tilt.toFixed(0)})`}>
    <circle r={r * 2.6} /><rect x={-r * 0.42} y={-r * 0.75} width={r * 0.84} height={r * 1.5} rx={r * 0.2} />
  </g>
))

/** D'où partent les cris (% de la largeur, hauteur en px, penché de) : jamais deux fois le même coin de suite */
const CHANTS = [[24, 36, -6], [74, 42, 5], [44, 48, 3], [78, 32, -4], [24, 44, 6], [60, 38, -3]] as const

/** `chant` : ce que le public scande en levant ses téléphones ; `loop` : il ne s'arrête pas tout seul */
export function Stage({ chant, loop }: { chant?: string; loop?: boolean }) {
  return (
    <div className={`stage${chant ? ' chant' : ''}${loop ? ' loop' : ''}`} aria-hidden="true">
      {BEAMS.map(([x, r, red], i) => <i key={x} className={red ? 'beam red' : 'beam'} style={{ left: `${x}%`, '--r': `${r}deg`, '--from': `${(i % 2 ? -1 : 1) * 46}deg`, animationDelay: `${i * 90}ms` } as CSSProperties} />)}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <defs><radialGradient id="torche"><stop offset="0" stopColor="#fff" stopOpacity=".75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient></defs>
        {[BACK, FRONT].map((c, i) => (
          <g key={i} className={i ? 'front' : 'back'}>
            <path className="arms" d={c.arms} strokeWidth={c.r * 0.85} />
            <path d={c.bodies} />
            <Phones list={c.phones} r={c.r} />
            {chant && <g className="more"><path className="arms" d={c.up} strokeWidth={c.r * 0.85} /><Phones list={c.more} r={c.r} /></g>}
          </g>
        ))}
      </svg>
      {chant && CHANTS.map(([x, y, r], i) => <b key={i} style={{ left: `${x}%`, bottom: `${y}px`, '--r': `${r}deg`, animationDelay: `${i * 420}ms` } as CSSProperties}>{chant} !</b>)}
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
