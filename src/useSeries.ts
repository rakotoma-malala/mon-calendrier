// Les gestes sur une série (page Séries, accueil), avec « Annuler ». Règles : `src/progress.ts` et `src/sequels.ts`.
import { useEffect } from 'react'
import { useToday } from './clock'
import { useCollection } from './collections'
import { nextEpisode, resumeAt } from './progress'
import { finish, keepSequels } from './sequels'
import { useStore } from './store'
import type { Media } from './types'

export function useSeries() {
  const { shows } = useStore(), { patch } = useCollection('medias'), day = useToday()
  return {
    /** Un épisode de plus */
    bump: (m: Media) => { const progress = nextEpisode(m.progress); patch(m.id, { progress }, `${m.title} : ${progress}`) },
    /** Terminé ; `wait` : en attente de la suite, même sans date */
    end: (m: Media, wait = false) => { const p = finish(m, shows, day, wait); patch(m.id, p, `${m.title} : ${p.sequel ? 'en attente de la suite' : 'terminé'}`) },
    /** La suite est là : on s'y remet */
    resume: (m: Media) => patch(m.id, { status: 'en-cours', progress: resumeAt(m), sequel: undefined }, `${m.title} : c’est reparti`),
    forget: (m: Media) => patch(m.id, { sequel: false }, `${m.title} : tu n’attends plus la suite`),
  }
}

/** À l'ouverture : les suites annoncées mettent les séries finies en attente */
export function SequelUpkeep() {
  const { data, shows, update } = useStore(), day = useToday()
  const news = keepSequels(data.medias, shows, day) !== data.medias
  useEffect(() => { if (news) update((d) => ({ ...d, medias: keepSequels(d.medias, shows, day) })) }, [news]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
