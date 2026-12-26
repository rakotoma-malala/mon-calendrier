// ---------------------------------------------------------------------------
// Données perso : forme vide, et remise au propre de tout ce qui entre dans l'app (stockage du
// téléphone, fichier importé). Une date ou une heure invalide ferait planter tous les écrans qui
// la lisent : elle est réparée ici, une fois pour toutes, sans jamais jeter la ligne (listes : src/lists.ts).
// ---------------------------------------------------------------------------
import type { AppData } from './types'
import { dayKey } from './dates'
import { emptyLists, fixLists } from './lists'
import { LIVERIES } from './livery'
import { SECTIONS } from './sections'
import { dict, isDay, isText, list, only, positive } from './valid'
import { normalizeWork } from './work'

export const emptyData = (): AppData => ({
  version: 1, ...emptyLists(), genshin: { checks: {} }, perfumeLog: {}, limits: {}, wearLog: {}, compliments: {}, menu: {}, diary: {}, trophies: {}, usuals: {}, work: normalizeWork(undefined),
})

/** Données complètes et sûres à afficher. Lève une erreur si ce n'est pas une sauvegarde de Paddock. */
export function normalizeData(raw: unknown, today = dayKey(new Date())): AppData {
  if (!raw || typeof raw !== 'object' || (raw as AppData).version !== 1) throw new Error('Fichier invalide')
  const j = raw as Partial<AppData>
  return {
    ...emptyData(), ...j, version: 1, ...fixLists(j, today),
    perfumeLog: dict(j.perfumeLog, (d, v) => isDay(d) && isText(v)),
    compliments: dict(j.compliments, (d, v) => isDay(d) && positive(v)),
    wearLog: dict(j.wearLog, (d, v) => isDay(d) && isText(v)),
    menu: dict(j.menu, (d, v) => isDay(d) && Array.isArray(v) && v.every(isText)),
    diary: dict(j.diary, (d, v) => isDay(d) && isText(v) && !!v.trim()),
    spoil: j.spoil && typeof j.spoil === 'object' ? { seen: list(j.spoil.seen).filter(isText) } : undefined,
    trophies: dict(j.trophies, (_, v) => isDay((v as { at?: unknown } | null)?.at)),
    challenge: isDay(j.challenge?.since) ? j.challenge : undefined,
    usuals: dict(j.usuals, (_, v) => positive(v)),
    city: j.city && isText(j.city.name) && Number.isFinite(j.city.lat) && Number.isFinite(j.city.lon) ? j.city : undefined,
    lastfm: j.lastfm && isText(j.lastfm.user) && j.lastfm.user.trim() && isText(j.lastfm.key) && j.lastfm.key.trim() ? { user: j.lastfm.user, key: j.lastfm.key, since: only(isDay, j.lastfm.since) } : undefined,
    layout: j.layout && typeof j.layout === 'object' ? { hide: list(j.layout.hide).filter(isText), order: list(j.layout.order).filter(isText), sections: SECTIONS.map((s) => s.id).filter((id) => list(j.layout!.sections).includes(id)) } : undefined,
    livery: LIVERIES.find((l) => l.id === j.livery)?.id,
    story: j.story && typeof j.story === 'object' ? { hide: list(j.story.hide).filter(isText) } : undefined,
    genshin: { ...j.genshin, checks: j.genshin?.checks ?? {} },
    limits: dict(j.limits, (_, v) => positive(v)),
    reaction: only(positive, j.reaction),
    share: j.share && isText(j.share.id) && isText(j.share.owner) ? { ...j.share, cancel: j.share.cancel && list(j.share.cancel).filter(isText) } : undefined,
    work: normalizeWork(j.work),
  }
}
