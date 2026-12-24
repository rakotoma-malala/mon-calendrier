// ---------------------------------------------------------------------------
// Liste de courses : seul endroit qui modifie `shopping` et `usuals` (achats habituels). Règles testées.
// ---------------------------------------------------------------------------
import { uid, useStore } from './store'
import type { ShopItem } from './types'

export interface Shop { shopping: ShopItem[]; usuals: Record<string, number> }

/** « 2 avocats », « 3x yaourts » → « Avocats », « Yaourts » : le nom sous lequel l'achat est retenu */
export function bareName(name: string) {
  const s = name.trim().replace(/^\d+\s*(x|×)?\s+/i, '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
const same = (a: string, b: string) => bareName(a).toLowerCase() === bareName(b).toLowerCase()

export const shoppingOps = {
  /** « lait, œufs, 2 avocats » : plusieurs d'un coup ; déjà dans la liste = remis à acheter, sans doublon */
  add: (s: Shop, text: string, makeId: () => string = uid): Shop => {
    let list = s.shopping
    for (const raw of text.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) {
      const name = raw.charAt(0).toUpperCase() + raw.slice(1)
      const old = list.find((x) => same(x.name, name))
      list = old ? list.map((x) => (x === old ? { ...x, name, done: false } : x)) : [...list, { id: makeId(), name }]
    }
    return { ...s, shopping: list }
  },
  toggle: (s: Shop, id: string): Shop => ({ ...s, shopping: s.shopping.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }),
  remove: (s: Shop, id: string): Shop => ({ ...s, shopping: s.shopping.filter((x) => x.id !== id) }),
  /** Fin des courses : ce qui est coché quitte la liste et compte dans les achats habituels */
  finish: (s: Shop): Shop => {
    const usuals = { ...s.usuals }
    for (const x of s.shopping.filter((y) => y.done)) {
      const key = Object.keys(usuals).find((k) => same(k, x.name)) ?? bareName(x.name)
      usuals[key] = (usuals[key] ?? 0) + 1
    }
    return { shopping: s.shopping.filter((x) => !x.done), usuals }
  },
  forget: (s: Shop, name: string): Shop => { const { [name]: _, ...usuals } = s.usuals; return { ...s, usuals } },
}

/** Achats habituels pas déjà dans la liste, du plus fréquent au moins fréquent */
export const usualsLeft = (s: Shop, max = 12) =>
  Object.entries(s.usuals).filter(([k]) => !s.shopping.some((x) => same(x.name, k))).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([k]) => k)

export function useShopping() {
  const { data, update } = useStore()
  const run = (fn: (s: Shop) => Shop, undoLabel?: string) => update((d) => ({ ...d, ...fn({ shopping: d.shopping, usuals: d.usuals }) }), undoLabel)
  return {
    items: data.shopping,
    left: data.shopping.filter((x) => !x.done).length,
    usuals: usualsLeft(data),
    add: (text: string) => run((s) => shoppingOps.add(s, text)),
    toggle: (id: string) => run((s) => shoppingOps.toggle(s, id)),
    remove: (id: string) => run((s) => shoppingOps.remove(s, id), 'Article supprimé'),
    finish: () => run(shoppingOps.finish),
    forget: (name: string) => run((s) => shoppingOps.forget(s, name)),
  }
}
