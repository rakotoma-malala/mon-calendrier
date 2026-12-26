// « Genshin » : une étoile filante traverse la nuit, sa couleur annonce la rareté, puis le lot apparaît.
import { useState } from 'react'
import { wishVerdict, type Wish as Draw } from '../../games'
import { useTakeover } from './takeover'

export function Wish({ draw, left, onAgain, onAdd, onClose }: {
  draw: Draw
  /** Vœux avant le 5 étoiles garanti */
  left: number
  onAgain: () => void; onAdd: () => void; onClose: () => void
}) {
  const box = useTakeover()
  /** Pressé : toucher le ciel montre le lot tout de suite */
  const [quick, setQuick] = useState(false)
  return (
    <dialog ref={box} tabIndex={-1} className={`wish s${draw.stars}${quick ? ' quick' : ''}`} aria-label="Le vœu" onClose={onClose} onPointerDown={(e) => { if (!(e.target as Element).closest('button')) setQuick(true) }}>
      <i className="comet" aria-hidden="true" />
      <i className="burst" aria-hidden="true" />
      <div className="wish-lot" role="status">
        <p className="wish-stars" role="img" aria-label={`${draw.stars} étoiles`}>{Array.from({ length: draw.stars }, (_, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>★</span>)}</p>
        <b>{draw.lot}</b>
        <p>{wishVerdict(draw.stars)}</p>
      </div>
      <p className="game-best">{left === 1 ? 'Le prochain est un 5 étoiles, c’est promis' : `5 étoiles garanti dans ${left} vœux au plus`}</p>
      <div className="game-acts">
        <button type="button" className="primary" onClick={onAgain}>Refaire un vœu</button>
        <button type="button" onClick={onAdd}>Mettre mon lot dans ma demande</button>
        <button type="button" className="link" onClick={onClose}>Retour sur terre</button>
      </div>
    </dialog>
  )
}
