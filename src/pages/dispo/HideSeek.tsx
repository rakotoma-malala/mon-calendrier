// Cache-cache : quelqu'un dépasse du bord de l'écran. On le touche, il file se cacher ailleurs ; trois fois, et il rentre.
import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react'

const ROUNDS = 6, FOUND = 3, SHOWN = 2700, AWAY = 420 // ms
type Side = 'left' | 'right' | 'low'
/** D'un bord à l'autre, puis par en bas */
const SIDES: [Side, Side, Side][] = [['left', 'right', 'low'], ['right', 'left', 'low']]

export function HideSeek({ face, laugh, onEnd }: { face: string; laugh: string; /** Combien de fois on l'a trouvé */ onEnd: (found: number) => void }) {
  const [round, setRound] = useState(0)
  const [out, setOut] = useState(false)
  const [caught, setCaught] = useState(false)
  const found = useRef(0)
  const [first] = useState(() => SIDES[Math.random() < 0.5 ? 0 : 1])
  const [places] = useState(() => Array.from({ length: ROUNDS }, () => 0.22 + Math.random() * 0.46))
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })

  const hide = () => {
    setOut(false)
    setTimeout(() => {
      if (found.current >= FOUND || round + 1 >= ROUNDS) return end.current(found.current)
      setCaught(false); setRound(round + 1)
    }, AWAY)
  }
  useEffect(() => {
    const show = setTimeout(() => setOut(true), round ? 380 : 60), bored = setTimeout(hide, SHOWN + round * -160)
    return () => { clearTimeout(show); clearTimeout(bored) }
  }, [round]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (caught) { const t = setTimeout(hide, 520); return () => clearTimeout(t) } }, [caught]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button type="button" className={`seek ${first[round % 3]}${out ? ' out' : ''}${caught ? ' caught' : ''}`} style={{ '--at': `${places[round] * 100}%` } as CSSProperties} aria-label="Attraper"
      onPointerDown={(e) => { e.stopPropagation(); if (!out || caught) return; found.current++; setCaught(true) }}>
      <span aria-hidden="true">{caught ? laugh : face}</span>
    </button>
  )
}

/** Tirer la page depuis le haut : deux yeux descendent, et suivent le doigt (`--pull`, `--look`, posés par la page) */
export const Eyes = ({ ref }: { ref: Ref<HTMLDivElement> }) => <div className="eyes" ref={ref} aria-hidden="true"><i /><i /></div>
