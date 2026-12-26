// Ce que le téléphone du visiteur retient de la page partagée (jamais envoyé, sauf le jeton pour ses propres demandes).
// Seul endroit qui lit ou écrit ces clés. Stockage injectable : localStorage dans l'app, Map en test.
import { secret } from './share'
import { newAnswers, type SecretId } from './fun'

export interface KeyStore { getItem(k: string): string | null; setItem(k: string, v: string): void }

const K = { token: 'paddock:visiteur', name: 'paddock:nom', seen: 'paddock:vus', accepted: 'paddock:acceptes', visits: 'paddock:visites', last: 'paddock:derniere', secrets: 'paddock:secrets', reaction: 'paddock:depart', wishes: 'paddock:voeux' }

export function visitorMemory(store: KeyStore = localStorage) {
  const json = <T,>(k: string, d: T): T => { try { return JSON.parse(store.getItem(k) ?? '') as T } catch { return d } }
  return {
    /** Jeton secret qui identifie ses demandes (créé au premier passage) */
    token() {
      let t = store.getItem(K.token)
      if (!t) { t = secret(); store.setItem(K.token, t) }
      return t
    },
    name: () => store.getItem(K.name) ?? '',
    setName: (n: string) => store.setItem(K.name, n),
    /** Compte une visite et renvoie le total */
    visit() {
      const n = +(store.getItem(K.visits) ?? 0) + 1
      store.setItem(K.visits, String(n))
      return n
    },
    /** Jours depuis la dernière ouverture (0 la première fois) ; note l'ouverture en cours */
    daysAway(now = Date.now()) {
      const last = +(store.getItem(K.last) ?? 0)
      store.setItem(K.last, String(now))
      return last ? Math.max(0, Math.floor((now - last) / 864e5)) : 0
    },
    secrets: () => json<SecretId[]>(K.secrets, []),
    /** Note un secret ; vrai seulement la première fois */
    find(id: SecretId) {
      const all = json<SecretId[]>(K.secrets, [])
      if (all.includes(id)) return false
      store.setItem(K.secrets, JSON.stringify([...all, id]))
      return true
    },
    bestReaction: () => json<number | undefined>(K.reaction, undefined),
    /** Garde le meilleur temps au départ et le renvoie */
    reaction(ms: number) {
      const best = Math.min(ms, json<number>(K.reaction, Infinity))
      store.setItem(K.reaction, String(best))
      return best
    },
    /** Vœux faits depuis le dernier 5 étoiles */
    wishes: () => json<number>(K.wishes, 0),
    wished: (stars: number) => store.setItem(K.wishes, String(stars === 5 ? 0 : json<number>(K.wishes, 0) + 1)),
    acceptedCount: () => json<string[]>(K.accepted, []).length,
    /**
     * Après lecture de ses demandes : cumule les RDV validés (même ceux que le serveur n'affiche plus)
     * et renvoie les réponses découvertes depuis la dernière visite (une seule fois chacune).
     */
    absorb<R extends { id: string; status: string }>(list: R[]) {
      const ids = [...new Set([...json<string[]>(K.accepted, []), ...list.filter((r) => r.status === 'accepted').map((r) => r.id)])]
      store.setItem(K.accepted, JSON.stringify(ids))
      const seen = json<Record<string, string>>(K.seen, {})
      const fresh = newAnswers(list, seen)
      for (const r of list) seen[r.id] = r.status
      store.setItem(K.seen, JSON.stringify(seen))
      return { accepted: ids.length, fresh }
    },
  }
}

/** Stockage en mémoire (tests) */
export const memoryStore = (): KeyStore => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) } }
