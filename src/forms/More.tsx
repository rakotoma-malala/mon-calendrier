// Bouton « Plus » de l'accueil : ce qu'on note plus rarement, à deux appuis au lieu de cinq.
import { useState } from 'react'
import { useStore } from '../store'
import { useChoreDone } from '../collections'
import { useItemEditor, type NewKind } from '../ItemEditor'
import { useToday } from '../clock'
import { choreState } from '../pense'
import { ShopAdd } from './ShopAdd'
import { DishChips } from './DishForm'
import { useShopping } from '../shopping'

const ITEMS: [NewKind, string, string][] = [
  ['achat', '🛒', 'Courses'], ['fait', '⏳', 'C’est fait'], ['cadeau', '🎁', 'Idée cadeau'], ['dette', '🤝', 'Qui doit quoi'], ['lieu', '🍽️', 'Resto, lieu'], ['papier', '📄', 'Papier'],
  ['envie', '💭', 'Envie d’achat'], ['valise', '🧳', 'Voyage'], ['compte', '⏱️', 'Compte à rebours'],
  ['billet', '🎟️', 'Billet'], ['sondage', '🗳️', 'On se voit quand ?'], ['semaine', '🗓️', 'Ma semaine'],
  ['mot', '📝', 'Mot du jour'], ['libre', '💬', 'Libre quand ?'],
]
export function More() {
  const { create } = useItemEditor()
  return <><h2>Noter autre chose</h2><div className="more">{ITEMS.map(([k, e, l]) => <button type="button" key={k} onClick={() => create(k)}><span aria-hidden="true">{e}</span>{l}</button>)}</div></>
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
