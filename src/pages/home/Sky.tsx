// Le ciel derrière la date : soleil ou lune à sa hauteur, étoiles, nuages, pluie, neige. Règles : `src/sky.ts`.
// Tout est décor : le texte garde sa place, et rien ne bouge avec « Réduire les animations ».
import { airOf, lookOf, momentOf, moonPath, moonPhase, type Air, type Phase } from '../../sky'

/** Étoiles toujours aux mêmes places, jamais derrière la date (`y` négatif : derrière l'heure de l'iPhone) */
const STARS = (() => {
  let s = 17
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 90 }, () => ({ x: r() * 100, y: -58 + r() * 210, r: 0.7 + r() * 1.1, o: 0.35 + r() * 0.6 })).filter((p) => p.y < 14 || p.x > 74).slice(0, 44)
})()
const CLOUD = 'M22 40C8 40 6 24 20 22C22 8 42 4 50 16C62 8 78 16 76 27C90 28 90 40 78 40Z'
/** [gauche %, haut px, largeur px] */
const CLOUDS: [number, number, number][] = [[76, 6, 92], [58, -26, 120], [88, 62, 84]]

export function skyOf(now: Date, place?: { lat: number; lon: number }, code?: number) {
  const m = momentOf(now, place), air = airOf(code), light = lookOf(m.phase, air), dark = lookOf(m.phase, air, true)
  const vars = Object.fromEntries((['l', 'd'] as const).flatMap((k) => { const v = k === 'l' ? light : dark; return [...v.stops.map((c, i) => [`--s${i}-${k}`, c]), [`--ink-${k}`, v.ink], [`--glass-${k}`, v.glass]] }))
  return { ...m, air, vars: vars as React.CSSProperties, clouds: air === 'clair' ? (code ? 1 : 0) : air === 'neige' ? 2 : 3 }
}

export function Sky({ phase, way, air, clouds, now }: { phase: Phase; way: number; air: Air; clouds: number; now: Date }) {
  const night = phase === 'nuit', up = Math.sin(Math.PI * way)
  return (
    <div className={`sky-bg ${phase} ${air}`} aria-hidden="true">
      <div className="sky-in">
        {night && air !== 'pluie' && air !== 'orage' && <div className={`sky-stars${air === 'clair' ? '' : ' few'}`}>
          {STARS.map((s, i) => <i key={i} className={i % 5 ? '' : 'twinkle'} style={{ left: `${s.x}%`, top: s.y, width: s.r * 2, height: s.r * 2, '--o': s.o, animationDelay: `${(i % 7) * -0.9}s` } as React.CSSProperties} />)}
          {air === 'clair' && <b />}
        </div>}
        {(air === 'clair' || air === 'gris') && (
          <div className="sky-orb" style={{ marginRight: 14 - (way - 0.5) * 20, top: 100 - up * 84 }}>
            {night ? <svg viewBox="-22 -22 44 44"><circle r="19" className="moon-dark" /><path d={moonPath(moonPhase(now), 19)} className="moon" /></svg> : <i className="sun" />}
          </div>
        )}
        {CLOUDS.slice(0, clouds).map(([x, y, w], i) => <svg key={i} className="cloud" viewBox="0 0 92 44" style={{ left: `${x}%`, top: y, width: w, animationDelay: `${i * -14}s` }}><path d={CLOUD} /></svg>)}
      </div>
      {(air === 'pluie' || air === 'orage') && <div className="sky-rain" />}
      {air === 'neige' && <><div className="sky-snow" /><div className="sky-snow far" /></>}
    </div>
  )
}
