// Le haut d'un écran : la place de l'objet et du très grand mot, dessinés derrière la page.
// Le mot est lu par VoiceOver, et s'écrit vraiment quand le téléphone n'a pas de 3D.
import { useMinute } from '../clock'
import { countdown } from '../pages/home/shared'
import { useDecor } from './Decor'
import type { Word } from './scene'

export function Space({ word }: { word?: Word }) {
  const { on } = useDecor()
  useMinute()
  const text = typeof word === 'object' ? countdown(new Date(word.until)) : word
  return <div className="space">{text && <p className={on ? 'lu' : 'word'} style={{ '--n': text.length } as React.CSSProperties}>{text}</p>}</div>
}
