// Menu de la semaine : ses plats habituels posés sur les jours, puis tout dans les courses. Règles testées.
import type { Dish } from './types'
import { addDays, dayKey, keyToDate } from './dates'
import { drawOther } from './draw'

export type Menu = Record<string, string[]>
/** `n` jours à partir de `from` */
export const daysFrom = (from: string, n = 7) => Array.from({ length: n }, (_, i) => dayKey(addDays(keyToDate(from), i)))
/** Plats du jour (ceux supprimés depuis sont ignorés) */
export const dishesOn = (menu: Menu, dishes: Dish[], day: string) => (menu[day] ?? []).map((id) => dishes.find((d) => d.id === id)).filter((d) => !!d)

export const menuOps = {
  toggle(menu: Menu, day: string, id: string): Menu {
    const cur = menu[day] ?? [], next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    const { [day]: _, ...rest } = menu
    return next.length ? { ...rest, [day]: next } : rest
  },
  /** Remplit les jours vides, sans resservir un plat tant que tous ne sont pas passés, ni deux jours de suite */
  fill(menu: Menu, dishes: Dish[], days: string[], rnd = Math.random): Menu {
    const out = { ...menu }
    const seen = days.flatMap((d) => dishesOn(menu, dishes, d).map((x) => x.id))
    for (const day of days) {
      if (dishesOn(out, dishes, day).length || !dishes.length) continue
      const done = Math.floor(seen.length / dishes.length) * dishes.length
      // Ni la veille ni le lendemain, si le choix le permet
      const near = [-1, 1].flatMap((n) => out[dayKey(addDays(keyToDate(day), n))] ?? []), other = dishes.filter((x) => !near.includes(x.id))
      const pick = drawOther(other.length ? other : dishes, seen.slice(done), rnd)!
      seen.push(pick.id)
      out[day] = [pick.id]
    }
    return out
  },
  clear: (menu: Menu, days: string[]): Menu => Object.fromEntries(Object.entries(menu).filter(([d]) => !days.includes(d))),
}

/** Ingrédients de tous les plats de ces jours, une seule fois chacun (à donner à `shop.add`) */
export function menuItems(menu: Menu, dishes: Dish[], days: string[]): string[] {
  const all = days.flatMap((d) => dishesOn(menu, dishes, d).flatMap((x) => x.items))
  return all.filter((x, i) => all.findIndex((y) => y.trim().toLowerCase() === x.trim().toLowerCase()) === i)
}
