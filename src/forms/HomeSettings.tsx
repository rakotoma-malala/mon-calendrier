// « Personnaliser l'accueil » : quelles cartes s'affichent et dans quel ordre (règles : `src/homeCards.ts`).
import { useStore } from '../store'
import { cardLabel, cardOrder, TOP } from '../homeCards'
import type { Layout } from '../types'
import { SpoilSwitch } from './Spoil'

const NONE: Layout = { hide: [], order: [], sections: [] }

/** Lire et changer l'affichage choisi (cartes et sections) */
export function useLayout() {
  const { data, update } = useStore()
  const layout = data.layout ?? NONE
  const set = (p: Partial<Layout>, undoLabel?: string) => update((d) => ({ ...d, layout: { ...(d.layout ?? NONE), ...p } }), undoLabel)
  return { layout, set }
}
export const flip = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])

export function HomeSettings({ close }: { close: () => void }) {
  const { layout, set } = useLayout()
  const order = cardOrder(layout.order)
  const move = (i: number, by: number) => { const l = [...order]; [l[i], l[i + by]] = [l[i + by], l[i]]; set({ order: l }) }
  const show = (id: string, label: string) => <label className="check grow"><input type="checkbox" checked={!layout.hide.includes(id)} onChange={() => set({ hide: flip(layout.hide, id) })} /><span className="grow">{label}</span></label>
  return (
    <div className="form arrange">
      <h2>Personnaliser l’accueil</h2>
      <p className="muted">Décoche ce que tu ne veux plus voir. Ce qui est coché n’apparaît que quand il y a quelque chose à dire.</p>
      <h3>En haut</h3>
      <ul className="tasks">
        {Object.entries(TOP).map(([id, label]) => <li key={id}>{show(id, label)}</li>)}
      </ul>
      <p className="muted">Les demandes de RDV restent toujours en haut : quelqu’un attend ta réponse.</p>
      <h3>« À voir », dans cet ordre</h3>
      <p className="muted">Les trois premières lignes sont affichées, le reste au toucher.</p>
      <ul className="tasks">
        {order.map((id, i) => {
          const label = cardLabel(id), name = label.replace(/^\S+ /, '')
          return (
            <li key={id}>
              {show(id, label)}
              <button type="button" aria-label={`Monter : ${name}`} disabled={!i} onClick={() => move(i, -1)}>↑</button>
              <button type="button" aria-label={`Descendre : ${name}`} disabled={i === order.length - 1} onClick={() => move(i, 1)}>↓</button>
            </li>
          )
        })}
      </ul>
      <h3>Résultats sportifs</h3>
      <SpoilSwitch />
      <button type="button" className="primary" onClick={close}>Terminé</button>
      {(layout.hide.length > 0 || layout.order.length > 0) && <button type="button" className="link" onClick={() => set({ hide: [], order: [] }, 'Accueil remis comme au début')}>Remettre comme au début</button>}
    </div>
  )
}
