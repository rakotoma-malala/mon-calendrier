// Pastille de couleur d'une pièce ; rien si la couleur n'est pas reconnue.
import { swatch } from '../wardrobe'

export function Swatch({ color }: { color: string }) {
  const c = swatch(color)
  return c ? <i className="swatch" style={{ background: c }} aria-hidden="true" /> : null
}
