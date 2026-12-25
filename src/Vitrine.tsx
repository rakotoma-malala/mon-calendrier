// Vitrine : une collection dessinée, sur des étagères éclairées. Toucher une pièce l'ouvre ; le bouton du haut en fait une image.
import { useState } from 'react'
import { Art } from './art/Art'
import { drawVitrine, type Piece } from './art/vitrine'
import { Icon } from './icons'
import { sendImage } from './sendLink'

interface Props { title: string; /** Titre sur l'image, à la première personne */ mine: string; count: string; color: string; pieces: Piece[]; per?: number }
export function Vitrine({ title, mine, count, color, pieces, per: wanted = 4 }: Props) {
  // Petit écran : une pièce de moins par étagère, les noms ne se coupent pas
  const per = Math.min(wanted, window.innerWidth < 360 ? 3 : 4)
  const [msg, setMsg] = useState<string>()
  const rows = Array.from({ length: Math.ceil(pieces.length / per) }, (_, i) => pieces.slice(i * per, (i + 1) * per))
  const share = async () => { try { setMsg(await sendImage(await drawVitrine({ title: mine, sub: count, color, pieces }), `${mine.toLowerCase().replace(/\s+/g, '-')}.png`)) } catch (e) { setMsg(`⚠️ ${(e as Error).message}`) } }
  return (
    <section className="vitrine" style={{ '--c': color, '--per': per } as React.CSSProperties}>
      <div className="vitrine-head">
        <h2>{title}<small>{count}</small></h2>
        <button type="button" onClick={() => void share()}><Icon name="share" size={18} /> Partager</button>
      </div>
      {msg && <p role="status">{msg}</p>}
      {rows.map((row) => (
        <ul key={row[0].id} className="shelf">
          {row.map((p) => (
            <li key={p.id}><button type="button" onClick={p.onClick}><span className="shelf-spot" style={{ '--k': p.scale ?? 1 } as React.CSSProperties}><Art of={p.art} /></span><span className="shelf-name">{p.name}</span></button></li>
          ))}
        </ul>
      ))}
    </section>
  )
}
