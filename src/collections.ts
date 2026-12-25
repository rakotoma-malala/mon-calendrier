// ---------------------------------------------------------------------------
// Collections perso (médias, jeux, Lego, parfums, garde-robe, lieux, pense-bête) : la seule façon d'y ajouter,
// modifier ou supprimer une fiche. Règles pures testées, hook pour les pages.
// ---------------------------------------------------------------------------
import { uid, useStore } from './store'
import type { AppData, Chore } from './types'
import { doneOn } from './pense'

type CollectionKey = 'medias' | 'games' | 'legos' | 'perfumes' | 'wears' | 'places' | 'chores' | 'papers' | 'gifts' | 'debts' | 'wishes' | 'trips' | 'dishes' | 'tickets'
type Item<K extends CollectionKey> = AppData[K][number]

export const collectionOps = {
  /** Ajoute la fiche, ou la remplace si son id existe déjà */
  upsert: <T extends { id: string }>(list: T[], x: T) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x]),
  patch: <T extends { id: string }>(list: T[], id: string, p: Partial<T>) => list.map((y) => (y.id === id ? { ...y, ...p } : y)),
  remove: <T extends { id: string }>(list: T[], id: string) => list.filter((y) => y.id !== id),
}

const REMOVED: Record<CollectionKey, string> = {
  medias: 'Titre supprimé', games: 'Jeu supprimé', legos: 'Set supprimé', perfumes: 'Parfum supprimé',
  wears: 'Pièce supprimée', places: 'Lieu supprimé', chores: 'Rappel supprimé', papers: 'Papier supprimé', gifts: 'Idée supprimée', debts: 'Ligne supprimée', wishes: 'Envie supprimée', trips: 'Valise supprimée', dishes: 'Plat supprimé', tickets: 'Billet supprimé',
}

export function useCollection<K extends CollectionKey>(key: K) {
  const { data, update } = useStore()
  const set = (f: (list: Item<K>[]) => Item<K>[], undoLabel?: string) => update((d) => ({ ...d, [key]: f((d[key] ?? []) as Item<K>[]) }), undoLabel)
  return {
    items: (data[key] ?? []) as Item<K>[],
    /** Nouvelle fiche (id créé ici) */
    add: (x: Omit<Item<K>, 'id'>) => set((l) => [...l, { ...x, id: uid() } as Item<K>]),
    save: (x: Item<K>) => set((l) => collectionOps.upsert(l, x)),
    /** `undoLabel` : propose « Annuler » */
    patch: (id: string, p: Partial<Item<K>>, undoLabel?: string) => set((l) => collectionOps.patch(l, id, p), undoLabel),
    remove: (id: string) => set((l) => collectionOps.remove(l, id), REMOVED[key]),
  }
}

/** « C'est fait » sur une chose à refaire (accueil, pense-bête, bouton Plus), avec « Annuler » */
export function useChoreDone() {
  const { update } = useStore()
  return (c: Chore, day: string) => update((d) => ({ ...d, chores: collectionOps.patch(d.chores, c.id, { done: doneOn(c, day) }) }), `${c.name} : fait`)
}
