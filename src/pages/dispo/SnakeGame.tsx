// « Snake » : un vieux téléphone, un serpent. On glisse le doigt n'importe où pour tourner.
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { crawl, FIELD, meals, newSnake, pace, snakeVerdict, type Heading } from '../../games'
import { useTakeover } from './takeover'

const KEYS: Record<string, Heading> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

export function SnakeGame({ onPlay, onAdd, onClose }: { onPlay: () => void; onAdd: (eaten: number) => void; onClose: () => void }) {
  const box = useTakeover()
  const [snake, setSnake] = useState(newSnake)
  const [going, setGoing] = useState(false)
  const turns = useRef<Heading[]>([]) // deux virages d'avance au plus : un angle serré se prend en un geste
  const finger = useRef<{ x: number; y: number } | undefined>(undefined)
  const eaten = meals(snake)

  useEffect(() => {
    if (!going || snake.dead) return
    const t = setTimeout(() => setSnake(crawl(snake, turns.current.shift())), pace(eaten))
    return () => clearTimeout(t)
  }, [snake, going, eaten])

  const turn = (h: Heading) => {
    if (snake.dead) return
    if (!going) { onPlay(); setGoing(true) }
    if (turns.current.length < 2 && turns.current.at(-1) !== h) turns.current.push(h)
  }
  const slide = (e: PointerEvent) => {
    const a = finger.current
    if (!a) return
    const dx = e.clientX - a.x, dy = e.clientY - a.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
    finger.current = { x: e.clientX, y: e.clientY } // le doigt peut enchaîner les virages sans se lever
  }
  const again = () => { turns.current = []; setSnake(newSnake()); setGoing(false) }
  return (
    <dialog ref={box} tabIndex={-1} className="game snake" aria-label="Le serpent" onClose={onClose}
      onKeyDown={(e) => { const h = KEYS[e.key]; if (h) { e.preventDefault(); turn(h) } }}
      onPointerDown={(e) => { if (!(e.target as Element).closest('button')) finger.current = { x: e.clientX, y: e.clientY } }} onPointerMove={slide} onPointerUp={() => { finger.current = undefined }} onPointerCancel={() => { finger.current = undefined }}>
      <div className="lcd">
        <p><span>{String(eaten).padStart(4, '0')}</span><span>{snake.dead ? 'Fin' : going ? 'Miam' : 'Prêt'}</span></p>
        <svg viewBox={`-.2 -.2 ${FIELD.w + 0.4} ${FIELD.h + 0.4}`} aria-hidden="true">
          <rect className="edge" x="-.1" y="-.1" width={FIELD.w + 0.2} height={FIELD.h + 0.2} />
          <path className="meal" d={`M${snake.meal[0] + 0.35} ${snake.meal[1] + 0.1}h.3v.25h.25v.3h-.25v.25h-.3v-.25h-.25v-.3h.25z`} />
          {snake.body.map(([x, y], i) => <rect key={i} className={i ? '' : 'head'} x={x + 0.04} y={y + 0.04} width=".92" height=".92" />)}
        </svg>
      </div>
      <div className="game-msg" role="status">
        {snake.dead ? <><b>{eaten} repas</b><p>{snakeVerdict(eaten)}</p></>
          : !going && <p>Glisse le doigt pour le faire tourner. Les murs se traversent, pas sa queue.</p>}
      </div>
      <div className="game-acts">
        {snake.dead && <button type="button" className="primary" onClick={again}>Rejouer</button>}
        {snake.dead && <button type="button" onClick={() => onAdd(eaten)}>Mettre mon score dans ma demande</button>}
        <button type="button" className="link" onClick={onClose}>Raccrocher</button>
      </div>
    </dialog>
  )
}
