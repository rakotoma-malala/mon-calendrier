// Les scènes plein écran (`SCENES`, `PLAYS`) : ce que chacune rend à la page (un score, un lot, un créneau, un secret en plus).
// Chargées à part, quand la personne commence une demande : la page s'ouvre sans elles.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mirrorTime, type SceneId, type SecretId } from '../../fun'
import { dish, makeWish, PITY, withClutch, withGoals, withSnake, withWish, type Wish as Draw } from '../../games'
import type { visitorMemory } from '../../visitorMemory'
import { Bricks } from './Bricks'
import { Cake } from './Cake'
import { Captcha } from './Captcha'
import { Clutch } from './Clutch'
import { Credits } from './Credits'
import { Deed } from './Deed'
import { Disc } from './Disc'
import { Door } from './Door'
import { Drop } from './Drop'
import { Feast } from './Feast'
import { Kaleido } from './Kaleido'
import { Lids } from './Lids'
import { Mist } from './Mist'
import { Orb } from './Orb'
import { Penalty } from './Penalty'
import { SnakeGame } from './SnakeGame'
import { Throttle } from './Throttle'
import { Wheel, type Plan } from './Wheel'
import { Wild } from './Wild'
import { Wish } from './Wish'

export interface SceneProps {
  nick: string; name: string; motif: string
  /** Jour et heure choisis, en toutes lettres */
  when?: string
  start: string; end: string
  /** Ce que la personne a écrit */
  text: string
  /** Créneaux entre lesquels elle hésite */
  plans: readonly Plan[]
  memory: ReturnType<typeof visitorMemory>
  /** La personne a joué ; `extra` = secret gagné en plus */
  onPlay: (extra?: SecretId) => void
  /** Ajoute une ligne au petit mot, puis ferme en disant `done` */
  onNote: (write: (message: string) => string, done: string) => void
  onClose: () => void
}

function Wishes({ nick, memory, onPlay, onNote, onClose }: SceneProps) {
  const [wish, setWish] = useState<{ draw: Draw; left: number; n: number }>()
  const cast = () => {
    const draw = makeWish(memory.wishes(), nick)
    memory.wished(draw.stars)
    if (draw.stars === 5) onPlay('cinq')
    setWish({ draw, left: PITY - memory.wishes(), n: Date.now() })
  }
  const began = useRef(false) // un seul vœu à l'ouverture, même si l'effet passe deux fois
  useEffect(() => { if (!began.current) { began.current = true; cast() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return wish && <Wish key={wish.n} draw={wish.draw} left={wish.left} onAgain={cast} onClose={onClose} onAdd={() => onNote((m) => withWish(m, wish.draw), 'Lot ajouté à ton petit mot 🌠')} />
}

const VIEW: Record<SceneId, (p: SceneProps) => ReactNode> = {
  lego: (p) => <Bricks onClose={p.onClose} />,
  brume: (p) => <Mist onClose={p.onClose} />,
  voeu: (p) => <Wishes {...p} />,
  penalty: (p) => <Penalty onPlay={p.onPlay} onClose={p.onClose} onAdd={(n) => p.onNote((m) => withGoals(m, n), 'Score ajouté à ton petit mot 🥅')} />,
  captcha: (p) => <Captcha nick={p.nick} onPlay={p.onPlay} onClose={p.onClose} />,
  generique: (p) => <Credits nick={p.nick} name={p.name} motif={p.motif} when={p.when} onClose={p.onClose} />,
  file: (p) => <Drop nick={p.nick} onClose={p.onClose} />,
  clutch: (p) => <Clutch onPlay={p.onPlay} onClose={p.onClose} onAdd={(ms) => p.onNote((m) => withClutch(m, ms), 'Temps ajouté à ton petit mot 🎯')} />,
  serpent: (p) => <SnakeGame onPlay={p.onPlay} onClose={p.onClose} onAdd={(n) => p.onNote((m) => withSnake(m, n), 'Score ajouté à ton petit mot 🐍')} />,
  sauvage: (p) => <Wild nick={p.nick} onPlay={p.onPlay} onClose={p.onClose} />,
  vroum: (p) => <Throttle onClose={p.onClose} />,
  faim: (p) => <Feast food={dish(p.text)} onClose={p.onClose} />,
  flemme: (p) => <Lids onClose={p.onClose} />,
  disque: (p) => <Disc onClose={p.onClose} />,
  marathon: (p) => <Deed nick={p.nick} name={p.name} when={p.when} onClose={p.onClose} />,
  chambre: (p) => <Door onClose={p.onClose} />,
  miroir: (p) => <Kaleido time={mirrorTime(p.start, p.end) ?? '11:11'} onClose={p.onClose} />,
  anniv: (p) => <Cake nick={p.nick} onClose={p.onClose} />,
  indecis: (p) => <Wheel plans={p.plans} onClose={p.onClose} />,
  bout: (p) => <Orb nick={p.nick} onClose={p.onClose} />,
}
export default function Scene({ id, ...p }: SceneProps & { id: SceneId }) { return VIEW[id](p) }
