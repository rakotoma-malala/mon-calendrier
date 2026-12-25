// ---------------------------------------------------------------------------
// « Ta story du jour » : ce qui peut aller sur l'image, d'après la journée. Règles pures, testées ; dessin : `storyPoster.ts`.
// Jamais ici : le budget, le travail, les événements perso et la ville. Une story se partage, l'agenda non.
// ---------------------------------------------------------------------------
import type { AppData, Perfume, SportEvent, Wear } from './types'
import { dayKey } from './dates'
import { wornOn } from './perfumes/log'
import { isPsg } from './special'
import { wearName } from './wardrobe'

export type StoryItem =
  | { k: 'parfum'; perfumes: Perfume[] }
  | { k: 'tenue'; wears: Wear[] }
  | { k: 'match'; kind: 'psg' | 'gp' | 'autre'; title: string; when: string; result?: string; competition: string }
  | { k: 'mot'; text: string }
  | { k: 'serie'; title: string; progress?: string }
export type StoryKey = StoryItem['k']
/** Dans l'ordre de l'image : ce que dit la case à cocher (à toi), le titre sur l'image (de toi) */
export const STORY: Record<StoryKey, { pick: string; title: string }> = {
  parfum: { pick: 'Ton parfum', title: 'Mon parfum' },
  tenue: { pick: 'Ta tenue', title: 'Ma tenue' },
  match: { pick: 'Ton match', title: 'Au programme' },
  mot: { pick: 'Ton mot du jour', title: 'Mon mot du jour' },
  serie: { pick: 'Ta série en cours', title: 'Je regarde' },
}
/** Assez pour raconter la journée, sans tasser l'image */
export const STORY_MAX = 4

export function storyItems(data: Pick<AppData, 'perfumes' | 'perfumeLog' | 'wears' | 'wearLog' | 'diary' | 'medias'>, sports: SportEvent[], day: string): StoryItem[] {
  const of = <T extends { id: string }>(ids: string[] | undefined, list: T[]) => (ids ?? []).flatMap((id) => list.find((x) => x.id === id) ?? [])
  const perfumes = of(wornOn(data.perfumeLog, day), data.perfumes), wears = of(wornOn(data.wearLog, day), data.wears)
  const today = sports.filter((e) => e.section !== 'medias' && dayKey(new Date(e.start)) === day).sort((a, b) => a.start.localeCompare(b.start))
  const psg = today.find((e) => e.section === 'foot' && isPsg(e.title)), m = psg ?? today.find((e) => e.section === 'moto') ?? today[0]
  const word = data.diary[day]?.trim(), serie = data.medias.find((x) => x.kind === 'serie' && x.status === 'en-cours')
  return [
    perfumes.length && { k: 'parfum' as const, perfumes },
    wears.length && { k: 'tenue' as const, wears },
    m && { k: 'match' as const, kind: m === psg ? 'psg' as const : m.section === 'moto' ? 'gp' as const : 'autre' as const, title: m.title, competition: m.competition, when: m.noTime ? '' : new Date(m.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), ...(m.result && !m.veiled ? { result: m.result } : {}) },
    word && { k: 'mot' as const, text: word },
    serie && { k: 'serie' as const, title: serie.title, ...(serie.progress ? { progress: serie.progress } : {}) },
  ].filter((x) => !!x)
}
/** Ce qui est dessiné : sans ce que tu as décoché, et pas plus que `STORY_MAX` */
export const storyShown = (items: StoryItem[], hide: string[]) => items.filter((x) => !hide.includes(x.k)).slice(0, STORY_MAX)
export const outfitNames = (wears: Wear[]) => wears.map(wearName)
