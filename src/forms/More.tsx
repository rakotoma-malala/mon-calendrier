// Le bouton « + » (accueil, Journée) : tout ce qu'on peut noter, et de quoi s'organiser.
import { useState } from 'react'
import { useStore } from '../store'
import { useChoreDone } from '../collections'
import { useItemEditor, type NewKind } from '../ItemEditor'
import { QuickAdd } from '../QuickAdd'
import { useToday } from '../clock'
import { choreState } from '../pense'
import { ShopAdd } from './ShopAdd'
import { DishChips } from './DishForm'
import { useShopping } from '../shopping'

type Item = [NewKind, string, string]
const NOTE: Item[] = [
  ['achat', '🛒', 'Courses'], ['fait', '⏳', 'C’est fait'], ['mot', '📝', 'Mot du jour'], ['billet', '🎟️', 'Billet'], ['valise', '🧳', 'Voyage'], ['compte', '⏱️', 'Compte à rebours'],
  ['cadeau', '🎁', 'Idée cadeau'], ['dette', '🤝', 'Qui doit quoi'], ['lieu', '🍽️', 'Resto, lieu'], ['envie', '💭', 'Envie d’achat'], ['papier', '📄', 'Papier'],
]
const TOOLS: Item[] = [['story', '📸', 'Ta story du jour'], ['soir', '🎲', 'Ce soir ?'], ['semaine', '🗓️', 'Ma semaine'], ['libre', '💬', 'Libre quand ?'], ['sondage', '🗳️', 'On se voit quand ?']]

/** La feuille « Ajouter » : le courant en grand, le reste en dessous */
export function More({ date }: { date: string }) {
  const { create } = useItemEditor()
  const grid = (l: Item[], tools?: boolean) => <div className={`more${tools ? ' tools' : ''}`}>{l.map(([k, e, label]) => <button type="button" key={k} onClick={() => create(k, date)}><span aria-hidden="true">{e}</span>{label}</button>)}</div>
  return <div className="add-sheet"><h2>Ajouter</h2><QuickAdd where="home" date={date} />{grid(NOTE)}<h3>Pour t’organiser</h3>{grid(TOOLS, true)}</div>
}

/** Ajout rapide à la liste de courses */
export function QuickShop() {
  const { items } = useShopping()
  const left = items.filter((x) => !x.done)
  return <><h2>🛒 À acheter</h2><ShopAdd /><DishChips />{left.length > 0 && <p className="muted">Dans la liste : {left.map((x) => x.name).join(', ')}</p>}</>
}

/** « C'est fait » : noter une chose à refaire, sans ouvrir le pense-bête */
export function QuickDone() {
  const { data } = useStore()
  const { create } = useItemEditor()
  const choreDone = useChoreDone()
  const day = useToday()
  // Ordre figé à l'ouverture : la ligne touchée ne change pas de place sous le doigt
  const [order] = useState(() => data.chores.map((c) => ({ id: c.id, left: choreState(c, day).left ?? 9e9 })).sort((a, b) => a.left - b.left).map((x) => x.id))
  const list = order.map((id) => data.chores.find((c) => c.id === id)).filter((c) => !!c)
  return (
    <>
      <h2>⏳ C’est fait</h2>
      {list.length > 0 && <ul className="tasks">{list.map((c) => {
        const s = choreState(c, day), done = s.last === day
        return <li key={c.id}><span className="grow">{c.name} <small className="muted">{s.label}</small></span><button type="button" className="do" disabled={done} onClick={() => choreDone(c, day)}>{done ? '✓ Fait' : 'Fait'}</button></li>
      })}</ul>}
      <button type="button" className="add-wide" onClick={() => create('refaire')}>+ Suivre autre chose</button>
    </>
  )
}
