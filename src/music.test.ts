import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyData, normalizeData } from './data'
import { bounds, connect, isDue, mergeTops, monthsOf, parsePlays, readTops, topsOf, usefulPeriods, WEEK, type Play, type Tops } from './music'
import { dataStorage, KEY } from './storage'

const NOW = new Date(2026, 11, 28, 14, 0), at = (day: number, h = 12) => new Date(2026, 11, day, h).getTime() / 1000
const listen = (artist: string, title: string, t: number) => ({ inserted_at: t, listened_at: t, track_metadata: { artist_name: artist, track_name: title, additional_info: {} } })
const FIRST = at(26)
const page = (listens: unknown[], oldest = FIRST) => ({ payload: { count: listens.length, listens, oldest_listen_ts: oldest, user_id: 'Moi' } })
/** Comme le vrai service : les écoutes d'avant `max_ts`, la plus récente d'abord */
const serve = (all: ReturnType<typeof listen>[], size = 1000) => (q: URLSearchParams) => page(all.filter((l) => l.listened_at < Number(q.get('max_ts') ?? 9e12)).sort((a, b) => b.listened_at - a.listened_at).slice(0, Math.min(size, Number(q.get('count')))), all.length ? Math.min(...all.map((l) => l.listened_at)) : 0)
const reply = (f: (q: URLSearchParams) => unknown, status = 200) => {
  const calls: URL[] = []
  vi.stubGlobal('fetch', async (url: string) => { const u = new URL(url); calls.push(u); return { ok: status === 200, status, json: async () => f(u.searchParams) } })
  return calls
}
afterEach(() => vi.unstubAllGlobals())
const acc = { user: 'Moi' }

describe('lecture de ListenBrainz', () => {
  it('garde artiste, titre et heure, et saute une ligne abîmée', () => {
    expect(parsePlays(page([listen('PLK', ' Demain ', at(27)), { listened_at: at(26), track_metadata: { artist_name: 'PLK' } }]))).toEqual({ plays: [{ at: at(27), artist: 'PLK', title: 'Demain' }], end: at(26), since: '2026-12-26' })
    expect(parsePlays(page([], 0))).toEqual({ plays: [], end: undefined, since: '' })
    expect(parsePlays(page([], FIRST)).since).toBe('2026-12-26') // rien si tôt, mais on sait quand ça commence
    expect(() => parsePlays({})).toThrow(/ne répond pas/)
  })
  it('compte : seul le pseudo part', async () => {
    const calls = reply(serve([]))
    expect(await connect(' @Moi é ')).toEqual({ user: 'Moi é' })
    expect(calls.map(String)).toEqual(['https://api.listenbrainz.org/1/user/Moi%20%C3%A9/listens?count=1'])
  })
  it('dit ce qui ne va pas', async () => {
    reply(() => ({ code: 404, error: 'Cannot find user: x' }), 404)
    await expect(connect('x')).rejects.toThrow(/pseudo/)
    reply(() => ({}), 429)
    await expect(readTops(acc, WEEK, NOW)).rejects.toThrow(/pause/)
    reply(() => ({}), 503)
    await expect(readTops(acc, WEEK, NOW)).rejects.toThrow('ListenBrainz ne répond pas. Réessaie dans un instant.')
    vi.stubGlobal('fetch', async () => { throw new TypeError('Load failed') })
    await expect(readTops(acc, WEEK, NOW)).rejects.toThrow('ListenBrainz ne répond pas. Réessaie dans un instant.')
  })
  it('lit toutes les pages, même quand deux écoutes ont la même heure, et s’arrête au début de la période', async () => {
    const all = [listen('PLK', 'A', at(28, 10)), listen('PLK', 'B', at(28, 9)), listen('PLK', 'C', at(28, 9)), listen('SDM', 'D', at(27)), listen('SDM', 'Trop vieux', at(3)), listen('SDM', 'Très vieux', at(2)), listen('SDM', 'Encore', at(1))]
    const calls = reply(serve(all, 2)), { tops, since } = await readTops(acc, WEEK, NOW)
    expect(tops).toMatchObject({ plays: 4, artists: [['PLK', 3], ['SDM', 1]], last: [{ title: 'A' }, { title: 'B' }, { title: 'C' }, { title: 'D' }] })
    expect(since).toBe('2026-12-01')
    expect(calls.length).toBeLessThan(6)
  })
  it('page pleine d’une seule seconde : la lecture avance quand même', async () => {
    const same = [1, 2, 3, 4].map((n) => listen('PLK', `S${n}`, at(28, 9)))
    const calls = reply(serve([...same, listen('PLK', 'Z', at(27))], 2)), { tops } = await readTops(acc, WEEK, NOW)
    expect(tops.artists[0][0]).toBe('PLK')
    expect(tops.last!.some((p) => p.title === 'Z')).toBe(true)
    expect(calls.length).toBeLessThan(8)
  })
  it('un mois ne garde que ses totaux', async () => {
    reply(serve([listen('PLK', 'A', at(28, 10))]))
    expect((await readTops(acc, '2026-12', NOW)).tops).toMatchObject({ plays: 1, last: undefined })
  })
})

describe('totaux', () => {
  const p = (artist: string, title: string, day: number): Play => ({ artist, title, at: at(day) })
  it('classe artistes et sons, sans séparer « plk » de « PLK »', () => {
    const t = topsOf([p('PLK', 'A', 1), p('plk', 'A', 2), p('SDM', 'A', 3), p('SDM', 'B', 4), p('PLK', 'C', 5)], 1)
    expect(t.artists).toEqual([['PLK', 3], ['SDM', 2]])
    expect(t.tracks[0]).toEqual(['A', 'plk', 2]) // même titre chez SDM : un autre son
    expect(t.tracks).toHaveLength(4)
  })
  it('l’année additionne ses mois', () => {
    const a = topsOf([p('PLK', 'A', 1), p('SDM', 'B', 1)], 1), b = topsOf([p('SDM', 'B', 2)], 5)
    expect(mergeTops([a, b])).toEqual({ at: 5, plays: 3, artists: [['SDM', 2], ['PLK', 1]], tracks: [['B', 'SDM', 2], ['A', 'PLK', 1]] })
    expect(mergeTops([])).toBeUndefined()
  })
})

describe('quand relire', () => {
  const read = (d: Date) => ({ at: d.getTime() }) as Tops
  it('toutes les 30 min, puis plus jamais une fois le mois fini depuis deux semaines', () => {
    expect(isDue('2026-12', undefined, NOW)).toBe(true)
    expect(isDue('2026-12', read(new Date(2026, 11, 28, 13, 45)), NOW)).toBe(false)
    expect(isDue('2026-12', read(new Date(2026, 11, 28, 13, 0)), NOW)).toBe(true)
    const later = new Date(2027, 5, 1)
    expect(isDue('2026-12', read(new Date(2027, 0, 5)), later)).toBe(true) // des écoutes ont pu arriver après
    expect(isDue('2026-12', read(new Date(2027, 0, 16)), later)).toBe(false)
    expect(isDue(WEEK, read(new Date(2027, 0, 16)), later)).toBe(true)
  })
  it('rien avant la première écoute ni dans le futur', () => {
    expect(usefulPeriods(monthsOf(2026), '2026-12-26', '2026-12-28')).toEqual(['2026-12'])
    expect(usefulPeriods(monthsOf(2026), '', '2026-12-28')).toEqual(['2026-12']) // compte encore vide
    expect(usefulPeriods(monthsOf(2026), undefined, '2026-12-28')).toHaveLength(12) // pas encore su
    expect(usefulPeriods([WEEK, '2027-01'], undefined, '2026-12-28')).toEqual([WEEK])
  })
  it('un mois va du premier au dernier jour, heure du téléphone', () => {
    expect(bounds('2026-12', NOW)).toEqual([new Date(2026, 11, 1), new Date(2027, 0, 1)])
  })
})

describe('ce qui reste sur le téléphone', () => {
  it('compte abîmé = pas de compte', () => {
    const of = (listenbrainz: unknown) => normalizeData({ ...emptyData(), listenbrainz }).listenbrainz
    expect([of({ user: ' ' }), of({}), of('x'), of(null)]).toEqual([undefined, undefined, undefined, undefined])
    expect(of({ user: 'moi' })).toEqual({ user: 'moi' })
  })
  it('stockage plein : les écoutes partent avant les copies de sauvegarde', () => {
    const m = new Map<string, string>(); let room = Infinity
    const size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0)
    const box = { get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k), setItem: (k: string, v: string) => { const had = m.get(k); m.set(k, v); if (size() > room) { if (had === undefined) m.delete(k); else m.set(k, had); throw new Error('plein') } } }
    const s = dataStorage(box, () => '2026-12-28')
    s.save(emptyData()); s.load()
    s.saveMusic({ user: 'moi', tops: 'x'.repeat(500) })
    room = size() + 10
    expect(s.save({ ...emptyData(), diary: { '2026-12-28': 'y'.repeat(200) } })).toBe(true)
    expect([s.music, s.copies(), m.get(KEY)!.includes('yyy')]).toEqual([null, ['2026-12-28'], true])
  })
})
