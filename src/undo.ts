import type { AppData } from './types'

// Annulation. Ne nomme aucune donnée : elle suit leur forme, donc un nouveau champ de `AppData` marche tout de suite.
// - liste de fiches (avec un `id`) : fiche par fiche ;
// - objet ou dictionnaire (menu, tenues portées, réglages…) : clé par clé ;
// - tout le reste : l'ancienne valeur.

type Row = { id: string }
type Dict = Record<string, unknown>
const isRows = (x: unknown): x is Row[] => Array.isArray(x) && x.every((r) => typeof r?.id === 'string')
const isDict = (x: unknown): x is Dict => !!x && typeof x === 'object' && !Array.isArray(x)

/** Comment défaire `before` → `after` sur la valeur actuelle ; undefined = rien n'a changé */
type Undo = ((now: unknown) => unknown) | undefined

function undoRows(before: Row[], after: Row[]): Undo {
  const now = new Map(after.map((x) => [x.id, x])), old = new Set(before.map((x) => x.id))
  const lost = before.flatMap((item, at) => (now.get(item.id) === item ? [] : [{ item, at }]))
  const added = new Set(after.filter((x) => !old.has(x.id)).map((x) => x.id))
  const put = (list: Row[], { item, at }: { item: Row; at: number }) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list.slice(0, at), item, ...list.slice(at)]
  return (list) => (isRows(list) ? lost.reduce(put, list.filter((x) => !added.has(x.id))) : before)
}

function undoDict(before: Dict, after: Dict): Undo {
  const steps = [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) => {
    const undo = undoValue(before[key], after[key])
    return undo ? [{ key, undo }] : []
  })
  if (!steps.length) return undefined
  return (dict) => {
    if (!isDict(dict)) return before
    const out = { ...dict }
    for (const { key, undo } of steps) {
      const v = undo(out[key])
      if (v === undefined) delete out[key]
      else out[key] = v
    }
    return out
  }
}

function undoValue(before: unknown, after: unknown): Undo {
  if (before === after) return undefined
  if (isRows(before) && isRows(after)) return undoRows(before, after)
  if (isDict(before) && isDict(after)) return undoDict(before, after)
  return () => before
}

/**
 * Remet ce que le changement `before` → `after` a retiré ou modifié et enlève ce qu'il a ajouté
 * (remboursement inscrit au budget, congés posés), sans toucher à ce qui a été fait depuis.
 */
export function undoOf(before: AppData, after: AppData): (d: AppData) => AppData {
  const undo = undoValue(before, after)
  return (d) => (undo ? (undo(d) as AppData) : d)
}
