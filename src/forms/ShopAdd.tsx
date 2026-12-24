// Ajouter à la liste de courses : plusieurs articles d'un coup, ou les habituels en un appui.
import { useState } from 'react'
import { useShopping } from '../shopping'

export function ShopAdd() {
  const shop = useShopping()
  const [text, setText] = useState('')
  return (
    <>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { shop.add(text); setText('') } }}>
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Article" placeholder="Lait, œufs, 2 avocats…" enterKeyHint="done" />
        <button disabled={!text.trim()}>Ajouter</button>
      </form>
      {shop.usuals.length > 0 && <div className="chips wrap usuals">{shop.usuals.map((n) => <button type="button" key={n} onClick={() => shop.add(n)}>+ {n}</button>)}</div>}
    </>
  )
}
