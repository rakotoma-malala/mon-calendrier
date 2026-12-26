// Les scènes plein écran, une par mot de `SCENES` : ce que chacune rend à la page (un score, un lot, un secret en plus).
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { type SceneId, type SecretId } from '../../fun'
import { makeWish, PITY, withClutch, withGoals, withSnake, withWish, type Wish as Draw } from '../../games'
import type { visitorMemory } from '../../visitorMemory'
import { Bricks } from './Bricks'
import { Captcha } from './Captcha'
import { Clutch } from './Clutch'
import { Credits } from './Credits'
import { Drop } from './Drop'
import { Mist } from './Mist'
import { Penalty } from './Penalty'
import { SnakeGame } from './SnakeGame'
import { Wild } from './Wild'
import { Wish } from './Wish'

/** Un jeu ouvert puis refermé sans jouer ne compte pas comme trouvé */
export const GAMES: ReadonlySet<SceneId> = new Set<SceneId>(['penalty', 'captcha', 'clutch', 'serpent', 'sauvage'])

export interface SceneProps {
  nick: string; name: string; motif: string
  /** Jour et heure choisis, en toutes lettres */
  when?: string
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
}
export const Scene = ({ id, ...p }: SceneProps & { id: SceneId }) => VIEW[id](p)
