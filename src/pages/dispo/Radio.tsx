// « Pilote » : la radio de bord, sous le champ où la personne vient de l'écrire. On appuie pour parler, on relâche, le stand répond.
import { useEffect, useRef, useState } from 'react'
import { nb } from '../../fun'
import { radio } from '../../games'

const BARS = 30
const flat = () => Array.from({ length: BARS }, () => 0.08)

export function Radio({ intro, nick, face }: { intro: string; nick: string; face: string }) {
  const [on, setOn] = useState<'you' | 'them'>()
  const [bars, setBars] = useState(flat)
  const [n, setN] = useState(0)
  const [said, setSaid] = useState('')
  const lines = radio(nick), line = nb(lines[(n - 1 + lines.length) % lines.length])
  const answer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(answer.current), [])
  // La voix : un trait de plus à droite, tant que ça parle
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => setBars((b) => [...b.slice(1), 0.2 + Math.random() * 0.8 * (Math.random() < 0.2 ? 0.3 : 1)]), 55)
    return () => clearInterval(t)
  }, [on])
  useEffect(() => {
    if (on !== 'them') return
    let i = 0
    const t = setInterval(() => { i += 2; setSaid(line.slice(0, i)); if (i >= line.length) { setOn(undefined); setBars(flat()) } }, 40)
    return () => clearInterval(t)
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps

  const talk = () => { clearTimeout(answer.current); setSaid(''); setBars(flat()); setOn('you') }
  const over = () => { if (on !== 'you') return; setOn(undefined); setN(n + 1); answer.current = setTimeout(() => { setBars(flat()); setOn('them') }, 420) }
  return (
    <div className={`onboard${on ? ` ${on}` : ''}`}>
      <p className="onboard-who"><span aria-hidden="true">{on === 'you' ? '🎙️' : face}</span><b>{on === 'you' ? 'Toi' : 'Stand'}</b><i aria-hidden="true">{bars.map((b, i) => <em key={i} style={{ transform: `scaleY(${b.toFixed(2)})` }} />)}</i></p>
      <p className="onboard-said" role="status">{said ? `« ${said}${said.length >= line.length ? '\u00a0»' : ''}` : on === 'you' ? 'Parle, on t’écoute.' : n ? '…' : intro}</p>
      <button type="button" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); talk() }} onPointerUp={over} onPointerCancel={over} onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { if (e.detail === 0) { talk(); setTimeout(() => { setOn(undefined); setN((x) => x + 1); setOn('them') }, 900) } }}>{on === 'you' ? 'Relâche pour finir' : 'Maintiens pour parler'}</button>
    </div>
  )
}
