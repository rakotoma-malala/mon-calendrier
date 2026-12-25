// Menu : un plat habituel par jour sur 7 jours, puis tous les ingrédients dans les courses d'un coup.
import { useState } from 'react'
import { useStore } from '../store'
import { useToday } from '../clock'
import { useShopping } from '../shopping'
import { keyToDate } from '../dates'
import { daysFrom, dishesOn, menuItems, menuOps, type Menu } from '../menu'
import { Sheet } from '../Sheet'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function MenuWeek() {
  const { data, update } = useStore()
  const shop = useShopping()
  const day = useToday()
  const [picking, setPicking] = useState<string>()
  const [added, setAdded] = useState<string[]>()
  const days = daysFrom(day), items = menuItems(data.menu, data.dishes, days), planned = days.filter((d) => dishesOn(data.menu, data.dishes, d).length).length
  const set = (fn: (m: Menu) => Menu, label?: string) => { setAdded(undefined); update((d) => ({ ...d, menu: fn(d.menu) }), label) }
  const name = (d: string) => cap(keyToDate(d).toLocaleDateString('fr-FR', { weekday: 'long' }))
  if (!data.dishes.length) return null
  return (
    <section className="menu-week">
      <h2 className="day">🍽️ Menu de la semaine</h2>
      <ul className="tasks">
        {days.map((d, i) => {
          const l = dishesOn(data.menu, data.dishes, d)
          return <li key={d}><button type="button" className="line" onClick={() => setPicking(d)}><small className="menu-day">{i === 0 ? 'Ce soir' : i === 1 ? 'Demain' : name(d)}</small>{l.length ? <b>{l.map((x) => x.name).join(', ')}</b> : <span className="muted">Choisir un plat</span>}</button></li>
        })}
      </ul>
      <div className="row two">
        {planned < 7 ? <button type="button" onClick={() => set((m) => menuOps.fill(m, data.dishes, days))}>🎲 Au hasard</button> : <button type="button" onClick={() => set((m) => menuOps.clear(m, days), 'Menu effacé')}>Tout effacer</button>}
        <button type="button" className="primary" disabled={!items.length} onClick={() => { shop.add(items.join(',')); setAdded(items) }}>🛒 Tout ajouter</button>
      </div>
      {added && <p className="added" role="status">✓ Dans les courses : {added.join(', ')}</p>}
      {picking && (
        <Sheet onClose={() => setPicking(undefined)}>
          <h2>{name(picking)}, on mange quoi ?</h2>
          <div className="chips wrap">{data.dishes.map((x) => { const on = (data.menu[picking] ?? []).includes(x.id); return <button type="button" key={x.id} className={on ? 'on' : ''} aria-pressed={on} onClick={() => set((m) => menuOps.toggle(m, picking, x.id))}>{x.name}</button> })}</div>
          <button type="button" className="add-wide primary" onClick={() => setPicking(undefined)}>C’est bon</button>
        </Sheet>
      )}
    </section>
  )
}
