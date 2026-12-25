// Liste de courses : toute la ligne se touche (au magasin, d'une main), puis le total part dans le budget.
import { useState } from 'react'
import { useStore } from '../store'
import { useBudget } from '../budget/budget'
import { useShopping } from '../shopping'
import { Empty, Line, PriceInput } from '../components'
import { Icon } from '../icons'
import { today } from '../dates'
import { newTx } from '../forms/TxForm'
import { ShopAdd } from '../forms/ShopAdd'
import { DishChips, DishForm } from '../forms/DishForm'
import { MenuWeek } from '../forms/MenuWeek'
import { Sheet } from '../Sheet'
import type { Dish } from '../types'

const CATEGORY = '🛒 Courses'

export default function Courses() {
  const { data } = useStore()
  const shop = useShopping()
  const { saveTx } = useBudget()
  const [paying, setPaying] = useState(false)
  const [total, setTotal] = useState<number>()
  /** Magasin proposé : celui de la dernière fois */
  const [label, setLabel] = useState(() => data.transactions.filter((t) => t.category === CATEGORY).sort((a, b) => b.date.localeCompare(a.date))[0]?.label ?? '')
  const [saved, setSaved] = useState(false)
  const [dish, setDish] = useState<{ edit?: Dish } | null>(null)
  const done = shop.items.filter((x) => x.done)
  const end = () => {
    if (total) { saveTx({ ...newTx('depense', today()), amount: total, label: label.trim() || 'Courses', category: CATEGORY }); setSaved(true) }
    shop.finish()
    setPaying(false)
    setTotal(undefined)
  }
  return (
    <>
      <ShopAdd />
      <DishChips onNew={() => setDish({})} />
      {shop.items.length ? (
        <ul className="tasks shop">
          {[...shop.items.filter((x) => !x.done), ...done].map((x) => (
            <li key={x.id} className={x.done ? 'got' : ''}>
              <button type="button" className="line" aria-pressed={!!x.done} onClick={() => { shop.toggle(x.id); setSaved(false) }}>
                <span className={`box${x.done ? ' on' : ''}`} aria-hidden="true">{x.done && <Icon name="check" size={16} />}</span>{x.name}
              </button>
              <button type="button" className="line-x" aria-label={`Enlever ${x.name}`} onClick={() => shop.remove(x.id)}><Icon name="close" size={18} /></button>
            </li>
          ))}
        </ul>
      ) : <Empty>{saved ? 'Dépense ajoutée au budget. La liste est vide.' : 'Rien à acheter. Écris plusieurs choses d’un coup, séparées par des virgules.'}</Empty>}
      {saved && shop.items.length > 0 && <p className="muted">✓ Dépense ajoutée au budget.</p>}
      {done.length > 0 && !paying && <button className="add-wide primary" onClick={() => setPaying(true)}>Courses finies ({done.length} article{done.length > 1 ? 's' : ''})</button>}
      {done.length > 0 && paying && (
        <form className="card form" onSubmit={(e) => (e.preventDefault(), end())}>
          <PriceInput value={total} onChange={setTotal} placeholder="Total payé en €" autoFocus />
          <input value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Magasin" placeholder="Magasin (facultatif)" />
          <button disabled={!total}>Ajouter la dépense au budget</button>
          <div className="row">
            <button type="button" className="grow" onClick={end} disabled={!!total}>Finir sans dépense</button>
            <button type="button" onClick={() => setPaying(false)}>Annuler</button>
          </div>
        </form>
      )}
      <MenuWeek />
      {data.dishes.length > 0 && (
        <details className="card">
          <summary className="muted">Mes plats habituels ({data.dishes.length})</summary>
          <ul className="tasks">{data.dishes.map((x) => <Line key={x.id} title={x.name} detail={x.items.join(', ')} onOpen={() => setDish({ edit: x })} />)}</ul>
        </details>
      )}
      {Object.keys(data.usuals).length > 0 && (
        <details className="card">
          <summary className="muted">Mes achats habituels ({Object.keys(data.usuals).length})</summary>
          <ul className="tasks">{Object.entries(data.usuals).sort((a, b) => b[1] - a[1]).map(([n, k]) => <li key={n}><span className="grow">{n} <small className="muted">{k} fois</small></span><button className="link" onClick={() => shop.forget(n)}>Oublier</button></li>)}</ul>
        </details>
      )}
      {dish && <Sheet onClose={() => setDish(null)}><DishForm editing={dish.edit} onDone={() => setDish(null)} /></Sheet>}
    </>
  )
}
