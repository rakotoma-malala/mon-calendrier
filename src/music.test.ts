import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyData, normalizeData } from './data'
import { bounds, connect, isDue, mergeTops, monthsOf, parsePlays, parseUser, readTops, topsOf, usefulPeriods, WEEK, type Play, type Tops } from './music'
import { dataStorage, KEY } from './storage'

const NOW = new Date(2026, 11, 28, 14, 0), at = (day: number, h = 12) => new Date(2026, 11, day, h).getTime() / 1000
const track = (artist: string, name: string, uts?: number) => ({ artist: { mbid: '', '#text': artist }, name, album: { '#text': '' }, ...(uts ? { date: { uts: String(uts), '#text': '' } } : { '@attr': { nowplaying: 'true' } }) })
const page = (tracks: unknown, totalPages = 1) => ({ recenttracks: { track: tracks, '@attr': { user: 'Moi', page: '1', totalPages: String(totalPages) } } })
const reply = (f: (q: URLSearchParams) => unknown) => {
  const calls: URLSearchParams[] = []
  vi.stubGlobal('fetch', async (url: string) => { const q = new URL(url).searchParams; calls.push(q); return { json: async () => f(q) } })
  return calls
}
afterEach(() => vi.unstubAllGlobals())
const acc = { user: 'Moi', key: 'k' }

describe('lecture de Last.fm', () => {
  it('ignore le titre en cours, et accepte une seule écoute hors liste', () => {
    expect(parsePlays(page([track('PLK', 'Petrouchka'), track('PLK', 'Demain', at(27))], 3))).toEqual({ plays: [{ at: at(27), artist: 'PLK', title: 'Demain' }], pages: 3 })
    expect(parsePlays(page(track('PLK', 'Demain', at(27)))).plays).toHaveLength(1)
    expect(parsePlays({ recenttracks: { track: [], '@attr': { totalPages: '0' } } })).toEqual({ plays: [], pages: 0 })
  })
  it('dit ce qui ne va pas', () => {
    expect(() => parsePlays({ error: 17, message: 'Login: User required to be logged in' })).toThrow(/cachées/)
    expect(() => parseUser({ error: 6, message: 'User not found' })).toThrow(/pseudo/)
    expect(() => parsePlays({})).toThrow(/ne répond pas/)
  })
  it('compte trouvé : pseudo officiel et jour d’inscription', async () => {
    const calls = reply((q) => (q.get('method') === 'user.getinfo' ? { user: { name: 'MoiMeme', registered: { unixtime: String(at(26)), '#text': at(26) } } } : page([])))
    expect(await connect(' @moimeme ', ' abc ')).toEqual({ user: 'MoiMeme', key: 'abc', since: '2026-12-26' })
    expect(calls.map((q) => [q.get('method'), q.get('user'), q.get('api_key')])).toEqual([['user.getinfo', 'moimeme', 'abc'], ['user.getrecenttracks', 'MoiMeme', 'abc']])
  })
  it('refuse un compte aux écoutes cachées, ou une mauvaise clé', async () => {
    reply((q) => (q.get('method') === 'user.getinfo' ? { user: { name: 'Moi' } } : { error: 17 }))
    await expect(connect('moi', 'k')).rejects.toThrow(/cachées/)
    reply(() => ({ error: 10, message: 'Invalid API key' }))
    await expect(connect('moi', 'k')).rejects.toThrow(/API key/)
  })
  it('sans réseau : un message, jamais une erreur brute', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Load failed') })
    await expect(readTops(acc, WEEK, NOW)).rejects.toThrow('Last.fm ne répond pas. Réessaie dans un instant.')
  })
  it('lit toutes les pages, sans compter deux fois une ligne décalée', async () => {
    const calls = reply((q) => page(q.get('page') === '1' ? [track('PLK', 'A', at(28, 10)), track('PLK', 'B', at(28, 9))] : [track('PLK', 'B', at(28, 9)), track('SDM', 'C', at(27)), track('SDM', 'Trop vieux', at(3))], 2))
    const t = await readTops(acc, WEEK, NOW)
    expect(calls).toHaveLength(2)
    expect(t).toMatchObject({ plays: 3, artists: [['PLK', 2], ['SDM', 1]], last: [{ title: 'A' }, { title: 'B' }, { title: 'C' }] })
    expect(calls[0].get('from')).toBe(String(new Date(2026, 11, 22).getTime() / 1000))
  })
  it('un mois ne garde que ses totaux', async () => {
    reply(() => page([track('PLK', 'A', at(28, 10))]))
    expect((await readTops(acc, '2026-12', NOW)).last).toBeUndefined()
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
  it('rien avant l’inscription ni dans le futur', () => {
    expect(usefulPeriods(monthsOf(2026), '2026-12-26', '2026-12-28')).toEqual(['2026-12'])
    expect(usefulPeriods(monthsOf(2026), '2026-12-05', '2026-12-28')).toEqual(['2026-11', '2026-12']) // une écoute peut dater d'avant l'inscription
    expect(usefulPeriods([WEEK, '2027-01'], undefined, '2026-12-28')).toEqual([WEEK])
  })
  it('un mois va du premier au dernier jour, heure du téléphone', () => {
    expect(bounds('2026-12', NOW)).toEqual([new Date(2026, 11, 1), new Date(2027, 0, 1)])
  })
})

describe('ce qui reste sur le téléphone', () => {
  it('compte abîmé = pas de compte', () => {
    const of = (lastfm: unknown) => normalizeData({ ...emptyData(), lastfm }).lastfm
    expect([of({ user: 'moi' }), of({ user: ' ', key: 'k' }), of('x')]).toEqual([undefined, undefined, undefined])
    expect(of({ user: 'moi', key: 'k', since: 'hier' })).toEqual({ user: 'moi', key: 'k', since: undefined })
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
