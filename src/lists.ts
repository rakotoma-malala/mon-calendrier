// ---------------------------------------------------------------------------
// Toutes les listes de fiches de Paddock, décrites une fois : comment réparer une fiche abîmée, ce que dit
// « … supprimé », et comment la recherche la montre. Une liste ajoutée à `AppData` et absente d'ici ne compile pas.
// ---------------------------------------------------------------------------
import type { ItemKind } from './agenda'
import type { AppData, GameStatus, LegoStatus, MediaKind, MediaStatus, PackItem, Perfume, SectionId, TicketKind, WearKind } from './types'
import { euros } from './budget/logic'
import { PLACE_KINDS } from './places'
import { shelfOf } from './progress'
import { repeatLabel, REPEATS } from './repeat'
import { ticketDetail } from './tickets'
import { among, isDay, isIso, isText, isTime, list, only, positive, rows } from './valid'
import { sortKind, countOf, wearName } from './wardrobe'

export interface Found {
  id: string
  section: SectionId
  /** Onglet de la section où se trouve la ligne */
  sub?: string
  title: string
  detail?: string
  /** Ligne de l'agenda : la toucher fait la même chose que là-bas (`opening`) */
  kind?: ItemKind
  /** Date de la ligne (AAAA-MM-JJ…), pour l'affichage et le tri */
  date?: string
  /** Match dont le résultat est caché (mode sans spoil) */
  veiled?: true
}

export type ListKey = { [K in keyof AppData]-?: AppData[K] extends { id: string }[] ? K : never }[keyof AppData]
type Row<K extends ListKey> = AppData[K][number]
interface List<T> {
  /** Fiche sûre à afficher : une date, une heure ou un nombre invalide ferait planter les écrans. undefined = irrécupérable */
  fix: (x: T, today: string) => T | undefined
  /** Présent = la liste se modifie avec `useCollection` */
  removed?: string
  /** null = pas dans la recherche ; `more` : cherché, pas affiché */
  find: ((x: T) => Found & { more?: string } | false) | null
}

const MEDIA: MediaKind[] = ['film', 'serie', 'livre'], SEEN: MediaStatus[] = ['a-voir', 'en-cours', 'termine'], PLAYED: GameStatus[] = ['a-jouer', 'en-cours', 'termine']
const BUILT: LegoStatus[] = ['a-construire', 'en-cours', 'construit', 'range', 'wishlist']
const WEARS: WearKind[] = ['sneakers', 'veste', 'pull', 'haut', 'bas', 'accessoire'], TICKETS: TicketKind[] = ['match', 'concert', 'train', 'avion', 'autre']

const join = (...p: (string | false | 0 | undefined)[]) => p.filter(Boolean).join(' · ') || undefined
const day = (s: unknown, today: string) => (isDay(s) ? s : today)

export const LISTS = {
  events: {
    fix: (e, today) => ({
      ...e, title: e.title ?? '', start: isIso(e.start) ? e.start : new Date(`${today}T12:00`).toISOString(), end: only(isIso, e.end), travel: only(positive, e.travel),
      ...(e.repeat ? { repeat: e.repeat in REPEATS ? e.repeat : undefined, repeatUntil: only(isDay, e.repeatUntil), skip: list(e.skip).filter(isDay), born: Number.isInteger(e.born) ? e.born : undefined } : {}),
    }),
    find: (e) => ({ id: e.id, kind: 'perso', section: e.section, title: e.title, detail: join(e.repeat && `🔁 ${repeatLabel(e)}`, e.note), date: e.start }),
  },
  tasks: {
    fix: (t, today) => ({ ...t, text: t.text ?? '', date: day(t.date, today), start: only(isTime, t.start), end: only(isTime, t.end) }),
    find: (t) => ({ id: t.id, kind: 'tache', section: 'travail', title: `${t.done ? '✅' : '⬜'} ${t.text}`, detail: t.note, date: t.date }),
  },
  transactions: {
    fix: (t, today) => ({ ...t, label: t.label ?? '', date: day(t.date, today), amount: Number(t.amount) || 0, trip: only(isText, t.trip) }),
    find: (t) => !t.ignored && { id: t.id, section: 'budget', title: t.label, detail: join(`${t.kind === 'revenu' ? '+' : '−'}${euros(t.amount)}`, t.category, t.note), date: t.date },
  },
  recurrings: {
    fix: (r, today) => ({ ...r, label: r.label ?? '', start: day(r.start, today), end: only(isDay, r.end), amount: Number(r.amount) || 0, ...(r.dates ? { dates: list(r.dates).filter(isDay) } : {}) }),
    find: (r) => ({ id: r.id, section: 'budget', title: `🔁 ${r.label}`, detail: join(euros(r.amount), r.category, r.note) }),
  },
  perfumes: {
    removed: 'Parfum supprimé',
    // Les photos d'une ancienne version prenaient toute la place
    fix: ({ photo: _p, ...p }: Perfume & { photo?: string }) => ({
      ...p, name: p.name ?? '', brand: p.brand ?? '', notes: { top: p.notes?.top ?? '', heart: p.notes?.heart ?? '', base: p.notes?.base ?? '' },
      seasons: p.seasons ?? [], moments: p.moments ?? [], level: p.level && isDay(p.level.at) && positive(p.level.part) ? p.level : undefined,
    }),
    find: (p) => ({ id: p.id, section: 'parfum', title: p.name, detail: join(p.brand, p.list === 'wishlist' && 'wishlist', p.finished && 'fini'), more: [p.notes.top, p.notes.heart, p.notes.base, p.perfumers].join(' ') }),
  },
  medias: {
    removed: 'Titre supprimé',
    fix: (m) => ({ ...m, title: m.title ?? '', kind: among(MEDIA, m.kind, 'film'), status: among(SEEN, m.status, 'a-voir'), finishedAt: only(isDay, m.finishedAt), sequel: m.sequel ? { season: only(positive, m.sequel.season), day: only(isDay, m.sequel.day), running: m.sequel.running === true || undefined } : m.sequel === false ? false : undefined }),
    find: (m) => ({ id: m.id, section: 'medias', sub: shelfOf(m), title: m.title, detail: join(m.year ? String(m.year) : undefined, m.progress, m.review) }),
  },
  games: {
    removed: 'Jeu supprimé',
    fix: (g) => ({ ...g, title: g.title ?? '', platform: g.platform ?? '', status: among(PLAYED, g.status, 'a-jouer'), finishedAt: only(isDay, g.finishedAt) }),
    find: (g) => ({ id: g.id, section: 'jeux', title: g.title, detail: join(g.platform, g.progress, g.review) }),
  },
  legos: {
    removed: 'Set supprimé',
    fix: (l, today) => ({ ...l, name: l.name ?? '', status: among(BUILT, l.status, 'a-construire'), addedAt: day(l.addedAt, today) }),
    find: (l) => ({ id: l.id, section: 'lego', title: l.name, detail: join(l.setNumber && `#${l.setNumber}`, l.theme, l.note) }),
  },
  wears: {
    removed: 'Pièce supprimée',
    fix: (w, today) => ({ ...w, name: w.name ?? '', kind: sortKind(w, among(WEARS, w.kind, 'accessoire')), addedAt: day(w.addedAt, today), color: only(isText, w.color), count: Number.isInteger(w.count) && w.count! > 1 ? w.count : undefined }),
    find: (w) => ({ id: w.id, section: 'style', title: wearName(w), detail: join(w.brand, countOf(w) > 1 && `${countOf(w)} exemplaires`) }),
  },
  places: {
    removed: 'Lieu supprimé',
    fix: (p) => ({ ...p, name: p.name ?? '', kind: p.kind in PLACE_KINDS ? p.kind : 'resto', status: p.status === 'fait' ? 'fait' : 'a-tester', doneAt: only(isDay, p.doneAt) }),
    find: (p) => ({ id: p.id, section: 'lieux', title: p.name, detail: join(p.where, p.status === 'fait' ? 'déjà fait' : 'à tester', p.review) }),
  },
  chores: {
    removed: 'Rappel supprimé',
    fix: (c) => ({ ...c, name: c.name ?? '', every: only(positive, c.every), done: list(c.done).filter(isDay).sort() }),
    find: (c) => ({ id: c.id, section: 'pense', sub: 'refaire', title: `⏳ ${c.name}`, detail: 'Dernière fois', date: c.done.at(-1) }),
  },
  papers: {
    removed: 'Papier supprimé',
    fix: (p, today) => ({ ...p, name: p.name ?? '', due: day(p.due, today), before: positive(p.before) ? p.before : 30 }),
    find: (p) => ({ id: `paper-${p.id}`, kind: 'papier', section: 'pense', sub: 'papiers', title: `📄 ${p.name}`, detail: p.note, date: p.due }),
  },
  gifts: {
    removed: 'Idée supprimée',
    fix: (g) => ({ ...g, who: g.who ?? '', idea: g.idea ?? '', givenAt: only(isDay, g.givenAt) }),
    find: (g) => ({ id: g.id, section: 'pense', sub: 'cadeaux', title: `🎁 ${g.idea}`, detail: join(`pour ${g.who}`, g.givenAt && 'offert') }),
  },
  debts: {
    removed: 'Ligne supprimée',
    fix: (d, today) => ({ ...d, who: d.who ?? '', amount: Number(d.amount) || 0, mine: !!d.mine, date: day(d.date, today), settledAt: only(isDay, d.settledAt) }),
    find: (x) => ({ id: x.id, section: 'pense', sub: 'dettes', title: `🤝 ${x.who}`, detail: join(`${x.mine ? 'tu dois' : 'te doit'} ${euros(x.amount)}`, x.what, x.settledAt && 'remboursé'), date: x.date }),
  },
  wishes: {
    removed: 'Envie supprimée',
    fix: (w, today) => ({ ...w, name: w.name ?? '', price: only(positive, w.price), addedAt: day(w.addedAt, today), askAt: day(w.askAt, today) }),
    find: (w) => ({ id: w.id, section: 'pense', sub: 'envies', title: `💭 ${w.name}`, detail: join(w.price && euros(w.price), w.decided === 'achete' ? 'acheté' : w.decided && 'plus envie'), date: w.addedAt }),
  },
  trips: {
    removed: 'Voyage supprimé',
    fix: (t, today) => {
      const from = day(t.from, today)
      return { ...t, name: t.name ?? '', from, to: isDay(t.to) && t.to >= from ? t.to : from, climate: among(['chaud', 'doux', 'froid'], t.climate, 'doux'), items: rows<PackItem>(t.items).map((x) => ({ ...x, name: x.name ?? '' })) }
    },
    find: (t) => ({ id: t.id, section: 'pense', sub: 'valises', title: `🧳 ${t.name}`, detail: 'Voyage', date: t.from, more: t.items.map((x) => x.name).join(' ') }),
  },
  tickets: {
    removed: 'Billet supprimé',
    fix: (t, today) => ({ ...t, name: t.name ?? '', kind: among(TICKETS, t.kind, 'autre'), day: day(t.day, today), time: only(isTime, t.time), end: only(isTime, t.end), travel: only(positive, t.travel) }),
    find: (t) => ({ id: `ticket-${t.id}`, kind: 'billet', section: 'pense', sub: 'billets', title: `🎟️ ${t.name}`, detail: ticketDetail(t), date: t.day }),
  },
  dishes: {
    removed: 'Plat supprimé',
    fix: (x) => ({ ...x, name: x.name ?? '', items: list(x.items).filter(isText) }),
    find: (x) => ({ id: x.id, section: 'courses', title: `🍝 ${x.name}`, detail: x.items.join(', ') }),
  },
  shopping: {
    fix: (s) => ({ ...s, name: s.name ?? '' }),
    find: (s) => ({ id: s.id, section: 'courses', title: s.name, detail: 'Liste de courses' }),
  },
  predictions: {
    fix: (p) => (isIso(p.start) && Array.isArray(p.kind === 'psg' ? p.score : p.podium) ? { ...p, title: p.title ?? '' } : undefined),
    find: null,
  },
  polls: {
    fix: (p, today) => {
      const slots = (list(p.slots) as typeof p.slots).filter((s) => isIso(s?.start) && isIso(s?.end))
      return slots.length ? { ...p, title: p.title ?? '', createdAt: day(p.createdAt, today), slots } : undefined
    },
    find: null,
  },
} satisfies { [K in ListKey]: List<Row<K>> }

/** Listes modifiables avec `useCollection` */
export type CollectionKey = { [K in ListKey]: (typeof LISTS)[K] extends { removed: string } ? K : never }[ListKey]
type AnyList = List<{ id: string }>
const all = Object.entries(LISTS) as unknown as [ListKey, AnyList][]
type Lists = Pick<AppData, ListKey>

export const emptyLists = () => Object.fromEntries(all.map(([k]) => [k, []])) as unknown as Lists
/** Chaque liste réparée, sans jamais jeter une fiche récupérable */
export const fixLists = (raw: Partial<Record<ListKey, unknown>>, today: string) =>
  Object.fromEntries(all.map(([k, l]) => [k, rows(raw[k]).flatMap((x) => l.fix(x, today) ?? [])])) as unknown as Lists
/** Toutes les fiches, comme la recherche les montre */
export const findable = (d: Lists): (Found & { more?: string })[] => all.flatMap(([k, l]) => (d[k] as { id: string }[]).flatMap((x) => l.find?.(x) || []))
