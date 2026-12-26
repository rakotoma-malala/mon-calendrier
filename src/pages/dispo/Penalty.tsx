// « Penalty » : cinq tirs. On glisse du ballon vers le but ; la direction vise, la vitesse lève le ballon.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { pick } from '../../fun'
import { aim, dive, goalsVerdict, shoot, SHOT_LINES, SHOTS, type Shot, type ShotResult, type Side } from '../../games'
import { useTakeover } from './takeover'

// Repères du dessin : but de 260 de large, ballon au point de penalty
const GOAL = { x: 180, y: 178, half: 130, h: 104 }, SPOT = { x: 180, y: 404 }
const REACH = (SPOT.y - GOAL.y) / GOAL.half
const FLY = 420, PAUSE = 1500 // ms
const COLOR: Record<ShotResult, string> = { goal: 'in', saved: 'no', post: 'no', out: 'no' }
const SHOUT: Record<ShotResult, string> = { goal: 'But !', saved: 'Arrêté', post: 'Poteau', out: 'Dehors' }

/** Où le ballon finit une fois sorti du pied, puis après le choc */
function landing({ x, y }: Shot, r: ShotResult) {
  const at = { x: GOAL.x + x * GOAL.half, y: GOAL.y - y * GOAL.h }
  if (r === 'out') return { at: { x: GOAL.x + x * GOAL.half * 1.5, y: at.y - 120 }, then: undefined }
  if (r === 'goal') return { at, then: { x: at.x, y: GOAL.y - 8 } }
  return { at, then: { x: at.x + (x || 0.4) * 50, y: GOAL.y + 74 } }
}

export function Penalty({ onPlay, onAdd, onClose }: { onPlay: () => void; onAdd: (goals: number) => void; onClose: () => void }) {
  const box = useTakeover()
  const start = useRef<{ x: number; y: number; t: number } | undefined>(undefined)
  const timers = useRef<number[]>([])
  const last = useRef<Shot | undefined>(undefined)
  const [past, setPast] = useState<ShotResult[]>([])
  const [shot, setShot] = useState<{ to: Shot; side: Side; result: ShotResult; line: string; hit: boolean }>()
  const done = past.length === SHOTS && !shot
  const goals = past.filter((r) => r === 'goal').length

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => clear, [])
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms))

  const kick = (e: PointerEvent) => {
    const a = start.current
    start.current = undefined
    if (!a || shot || done) return
    const to = aim(e.clientX - a.x, a.y - e.clientY, e.timeStamp - a.t, REACH)
    if (!to) return
    const side = dive(last.current), result = shoot(to, side), s = { to, side, result, line: pick(SHOT_LINES[result]) }
    last.current = to
    onPlay()
    setShot({ ...s, hit: false })
    later(FLY, () => { setShot({ ...s, hit: true }); setPast((p) => [...p, result]) })
    later(FLY + PAUSE, () => setShot(undefined))
  }
  const again = () => { clear(); last.current = undefined; setShot(undefined); setPast([]) }

  const path = shot && landing(shot.to, shot.result)
  const ball = path ? (shot.hit && path.then) || path.at : SPOT
  return (
    <dialog ref={box} tabIndex={-1} className="game pen" aria-label="Tirs au but" onClose={onClose}
      onPointerDown={(e) => { if (!(e.target as Element).closest('button')) start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp } }} onPointerUp={kick} onPointerCancel={() => { start.current = undefined }}>
      <p className="game-top">Tirs au but</p>
      <ol className="pen-score" aria-label={`${goals} sur ${past.length}`}>{Array.from({ length: SHOTS }, (_, i) => <li key={i} className={past[i] ? COLOR[past[i]] : ''} />)}</ol>
      <svg viewBox="0 0 360 440" aria-hidden="true">
        <defs>
          <pattern id="filet" width="13" height="13" patternUnits="userSpaceOnUse"><path d="M0 0H13M0 0V13" /></pattern>
        </defs>
        {[178, 214, 262, 326, 412, 528, 684].map((y, i, all) => <rect key={y} className={i % 2 ? 'grass b' : 'grass'} x="-600" y={y} width="1560" height={(all[i + 1] ?? 1400) - y} />)}
        <path className="line" d="M-200 178H560M96 250H264M96 250L78 178M264 250L282 178" />
        <circle className="spot" cx={SPOT.x} cy={SPOT.y + 15} r="4" />
        <path className={`net${shot?.hit && shot.result === 'goal' ? ' in' : ''}`} d="M50 178V74H310V178L288 164V90H72V164Z M72 90H288V164H72Z" />
        <g className={`keeper${shot ? ` d${shot.side}` : ''}`}>
          <path className="legs" d="M171 150L167 177M189 150L193 177" />
          <path className="arms" d="M168 122L146 104M192 122L214 104" />
          <rect x="165" y="116" width="30" height="38" rx="10" /><circle className="skin" cx="180" cy="104" r="10" />
          <circle className="glove" cx="145" cy="102" r="6.5" /><circle className="glove" cx="215" cy="102" r="6.5" />
        </g>
        <path className="frame" d="M50 178V74H310V178" />
        <g className={`ball${shot ? (shot.hit ? ' hit' : ' fly') : ''}`} style={{ transform: `translate(${ball.x}px, ${ball.y}px) scale(${shot ? 0.5 : 1})` }}>
          <circle r="19" /><path d="M0 -8L7.6 -2.5L4.7 6.5H-4.7L-7.6 -2.5Z M0 -19L5 -14L0 -11L-5 -14Z M18 -6L13 -1L16 5L18.6 3Z M-18 -6L-13 -1L-16 5L-18.6 3Z M9 16.5L6 11L12 9L15 11.5Z M-9 16.5L-6 11L-12 9L-15 11.5Z" />
        </g>
      </svg>
      <div className="game-msg" role="status">
        {done ? <><b>{goals} sur {SHOTS}</b><p>{goalsVerdict(goals)}</p></>
          : shot?.hit ? <><b>{SHOUT[shot.result]}</b><p>{shot.line}</p></>
            : <p>{past.length ? `Tir n° ${past.length + 1}. Le gardien retient tes habitudes.` : 'Glisse le doigt du ballon vers le but. Plus c’est rapide, plus ça monte.'}</p>}
      </div>
      <div className="game-acts">
        {done && <button type="button" className="primary" onClick={again}>Rejouer</button>}
        {done && <button type="button" onClick={() => onAdd(goals)}>Mettre mon score dans ma demande</button>}
        <button type="button" className="link" onClick={onClose}>Retour au vestiaire</button>
      </div>
    </dialog>
  )
}
