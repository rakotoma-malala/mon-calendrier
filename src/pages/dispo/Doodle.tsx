// « Tu veux que je te fasse un dessin ? » : le dessin, au feutre, trait par trait. On l'arrache d'un doigt.
import { useEffect, useRef, useState } from 'react'

/** Dans l'ordre où la main les trace ; `red` = l'autre feutre */
const LINES: [d: string, red?: true][] = [
  ['M28 34C80 28 150 30 212 34C214 80 214 120 211 168C150 172 82 171 29 167C26 122 27 78 28 34Z'], ['M28 62C90 58 160 60 212 62'], ['M66 24L67 44'], ['M172 23L173 43'],
  ['M120 82C108 82 104 92 107 100C110 109 130 110 134 99C137 89 131 82 120 82Z'], ['M121 107C120 120 121 132 120 142'], ['M120 142C114 150 110 157 106 164'], ['M120 142C127 150 131 157 135 164'],
  ['M121 116C108 118 99 124 104 130C114 132 128 124 141 122'], ['M121 117C134 118 144 124 139 131C129 134 114 126 100 123'],
  ['M112 93L116 96'], ['M130 93L126 96'], ['M114 103C119 99 124 100 127 103'],
  ['M40 72C92 104 150 136 202 160', true], ['M202 73C150 104 92 135 41 160', true],
]

export function Doodle({ onEnd }: { onEnd: () => void }) {
  const [torn, setTorn] = useState(false)
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => { const t = setTimeout(() => (torn ? end.current() : setTorn(true)), torn ? 480 : 5600); return () => clearTimeout(t) }, [torn])
  return (
    <button type="button" className={`doodle${torn ? ' torn' : ''}`} aria-label="Le dessin : non, c’est occupé. Arracher la feuille" onClick={(e) => { e.stopPropagation(); setTorn(true) }}>
      <svg viewBox="0 0 240 200" aria-hidden="true">{LINES.map(([d, red], i) => <path key={i} d={d} pathLength="1" className={red ? 'red' : ''} style={{ animationDelay: `${i * 105 + (red ? 160 : 0)}ms` }} />)}</svg>
    </button>
  )
}
