// ---------------------------------------------------------------------------
// Collections perso (médias, jeux, Lego, parfums) : la seule façon d'y ajouter,
// modifier ou supprimer une fiche. Règles pures testées, hook pour les pages.
// ---------------------------------------------------------------------------
import { uid, useStore } from './store'
import type { AppData } from './types'

type CollectionKey = 'medias' | 'games' | 'legos' | 'perfumes'
type Item<K extends CollectionKey> = AppData[K][number]

export const collectionOps = {
  /** Ajoute la fiche, ou la remplace si son id existe déjà */
  upsert: <T extends { id: string }>(list: T[], x: T) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x]),
  patch: <T extends { id: string }>(list: T[], id: string, p: Partial<T>) => list.map((y) => (y.id === id ? { ...y, ...p } : y)),
  remove: <T extends { id: string }>(list: T[], id: string) => list.filter((y) => y.id !== id),
}

const REMOVED: Record<CollectionKey, string> = { medias: 'Titre supprimé', games: 'Jeu supprimé', legos: 'Set supprimé', perfumes: 'Parfum supprimé' }

export function useCollection<K extends CollectionKey>(key: K) {
  const { data, update } = useStore()
  const set = (f: (list: Item<K>[]) => Item<K>[], undoLabel?: string) => update((d) => ({ ...d, [key]: f((d[key] ?? []) as Item<K>[]) }), undoLabel)
  return {
    items: (data[key] ?? []) as Item<K>[],
    /** Nouvelle fiche (id créé ici) */
    add: (x: Omit<Item<K>, 'id'>) => set((l) => [...l, { ...x, id: uid() } as Item<K>]),
    save: (x: Item<K>) => set((l) => collectionOps.upsert(l, x)),
    patch: (id: string, p: Partial<Item<K>>) => set((l) => collectionOps.patch(l, id, p)),
    remove: (id: string) => set((l) => collectionOps.remove(l, id), REMOVED[key]),
  }
}
