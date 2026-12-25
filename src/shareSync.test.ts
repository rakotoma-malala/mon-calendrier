import { describe, expect, it } from 'vitest'
import { emptyData, normalizeData } from './data'
import { memoryBackend, type ShareBackend } from './shareClient'
import { dropEvent, mergeRdv, shareSync, type ShareView } from './shareSync'
import type { AppData, SportEvent } from './types'
import type { Slot } from './share'

const now = () => new Date('2026-12-15T12:00:00Z')
const owner = { id: 'lien-aaaaaaaaaaaaaaaa', owner: 'cle-bbbbbbbbbbbbbbbbbb' }
const SAM = 'visiteur-sam-xxxxxxxx'
const T = (d: number, h: number) => `2026-12-${d}T${h}:00:00.000Z`
const cafe = (d = 18, h = 18) => ({ name: 'Sam', motif: 'café', message: 'au port', start: T(d, h), end: T(d, h + 1) })
const psg: SportEvent = { id: 'm1', section: 'foot', title: 'PSG – Lyon', start: T(20, 20), competition: 'Ligue 1' }

/** Un téléphone : ses données, ce qu'il affiche, sa synchro */
function phone(server: ShareBackend, start: Partial<AppData> = { share: owner }, sports: SportEvent[] = [psg]) {
  const p = {
    data: { ...emptyData(), ...start } as AppData, view: { requests: [] } as ShareView, busy: [] as Slot[], writes: 0,
    sync: undefined as unknown as ReturnType<typeof shareSync>,
    status: async () => (await server.mine(p.data.share?.id ?? owner.id, SAM)).map((r) => [r.status, r.start_at, r.moved]),
    rdv: () => p.data.events.filter((e) => e.rdv),
    accept: async () => { await p.sync.publish(); await p.sync.answer(p.view.requests.find((r) => r.status === 'pending')!.id, 'accepted') },
  }
  p.sync = shareSync(server, {
    read: () => ({ data: p.data, sports, busy: () => p.busy }),
    update: (fn) => { const next = fn(p.data); if (next !== p.data) { p.data = next; p.writes++ } },
    show: (x) => { p.view = { ...p.view, ...x } },
  }, now)
  return p
}
const setup = async () => {
  const server = memoryBackend(now), p = phone(server)
  await p.sync.publish()
  await server.request(owner.id, SAM, cafe())
  return { server, p }
}

describe('RDV accepté', () => {
  it('entre dans l’agenda, puis plus rien ne bouge', async () => {
    const { p } = await setup()
    await p.accept()
    expect(p.rdv()).toMatchObject([{ section: 'sorties', title: 'RDV · Sam · café', note: 'au port', start: T(18, 18), end: T(18, 19) }])
    const w = p.writes
    await p.sync.publish(); await p.sync.refresh()
    expect([p.writes - w, await p.status()]).toEqual([0, [['accepted', T(18, 18), false]]])
  })
  it('revenir à une copie d’avant l’accord n’annule rien : le RDV revient dans l’agenda', async () => {
    const { p } = await setup()
    const copy = p.data
    await p.accept()
    p.data = copy
    await p.sync.publish()
    expect(await p.status()).toEqual([['accepted', T(18, 18), false]])
    expect(p.rdv()).toMatchObject([{ title: 'RDV · Sam · café', start: T(18, 18) }])
  })
  it('réponse vide du serveur : rien ne bouge, et l’erreur se voit', async () => {
    const { server, p } = await setup()
    await p.accept()
    server.requests = async () => null as never
    await p.sync.refresh()
    expect([p.rdv().length, p.view.requests.length, p.view.error]).toEqual([1, 1, 'demandes illisibles'])
  })
  it('ton « Supprimer » annule chez la personne, même fait sans réseau', async () => {
    const { server, p } = await setup()
    await p.accept()
    const works = server.setStatus
    server.setStatus = async () => { throw new Error('serveur injoignable') }
    p.data = dropEvent(p.data, p.rdv()[0].id)
    await p.sync.publish()
    expect([p.view.error, p.rdv(), (await p.status())[0][0]]).toEqual(['serveur injoignable', [], 'accepted'])
    server.setStatus = works
    await p.sync.refresh()
    expect([p.view.error, p.rdv(), (await p.status())[0][0], p.data.share!.cancel]).toEqual([undefined, [], 'cancelled', undefined])
    expect(p.view.requests[0].status).toBe('cancelled')
  })
  it('la suppression à envoyer survit à la fermeture de l’app', async () => {
    const { server, p } = await setup()
    await p.accept()
    const again = phone(server, normalizeData(JSON.parse(JSON.stringify(dropEvent(p.data, p.rdv()[0].id)))))
    await again.sync.publish()
    expect((await p.status())[0][0]).toBe('cancelled')
  })
  it('un RDV déjà annulé, revenu avec une vieille copie, ressort de l’agenda', async () => {
    const { p } = await setup()
    await p.accept()
    const copy = p.data
    p.data = dropEvent(p.data, p.rdv()[0].id)
    await p.sync.refresh()
    p.data = copy
    await p.sync.refresh()
    expect(p.rdv()).toEqual([])
  })
  it('accepté sur un autre téléphone : il arrive ici, rien n’est annulé', async () => {
    const { server, p } = await setup()
    const old = phone(server)
    await p.accept()
    await old.sync.publish()
    expect([old.rdv().length, (await p.status())[0][0]]).toEqual([1, 'accepted'])
  })
})

describe('RDV déplacé', () => {
  const shift = (p: ReturnType<typeof phone>, start: string, end?: string) => { p.data = { ...p.data, events: p.data.events.map((e) => (e.rdv ? { ...e, start, end } : e)) } }
  it('dans Paddock : la personne reçoit le nouvel horaire, une seule fois', async () => {
    const { server, p } = await setup()
    await p.accept()
    shift(p, T(19, 10), T(19, 11))
    await p.sync.publish()
    expect(await p.status()).toEqual([['accepted', T(19, 10), true]])
    server.move = async () => { throw new Error('déjà envoyé') }
    await p.sync.refresh()
    expect([p.view.error, p.view.requests[0].start_at]).toEqual([undefined, T(19, 10)])
  })
  it('sans heure de fin, il garde la durée convenue', async () => {
    const { p } = await setup()
    await p.accept()
    shift(p, T(19, 10))
    await p.sync.publish()
    expect(p.view.requests[0]).toMatchObject({ start_at: T(19, 10), end_at: T(19, 11) })
  })
  it('revenir à une copie d’avant le déplacement ne redéplace rien chez la personne', async () => {
    const { p } = await setup()
    await p.accept()
    const copy = p.data
    shift(p, T(19, 10), T(19, 11))
    await p.sync.publish()
    p.data = copy
    await p.sync.publish()
    expect([(await p.status())[0][1], p.rdv()[0].start]).toEqual([T(19, 10), T(19, 10)])
  })
  it('RDV d’avant cette version (sans horaire retenu) : rien n’est envoyé', async () => {
    const { p } = await setup()
    await p.accept()
    p.data = { ...p.data, events: p.data.events.map(({ rdvAt: _, ...e }) => e) }
    await p.sync.publish()
    expect([(await p.status())[0], typeof p.rdv()[0].rdvAt]).toEqual([['accepted', T(18, 18), false], 'string'])
  })
  it('modifié par la personne : il sort de l’agenda jusqu’à ton accord', async () => {
    const { server, p } = await setup()
    await p.accept()
    await server.edit(owner.id, SAM, p.rdv()[0].rdv!, { motif: 'ciné', message: '', start: T(20, 10), end: T(20, 12) })
    await p.sync.refresh()
    expect([p.rdv(), p.view.requests[0].status]).toEqual([[], 'pending'])
    await p.accept()
    expect(p.rdv()).toMatchObject([{ title: 'RDV · Sam · ciné', start: T(20, 10) }])
  })
})

it('les autres événements ne sont jamais touchés, et sans changement la même référence est rendue', () => {
  const d = { ...emptyData(), events: [{ id: 'e', section: 'sorties', title: 'Resto', start: T(18, 18) }] } as AppData
  expect(mergeRdv(d, [])).toBe(d)
  expect(dropEvent(d, 'e')).toEqual({ ...d, events: [] })
})

describe('ordre des envois', () => {
  it('accepter pendant une lecture lente : le RDV reste dans l’agenda', async () => {
    const { server, p } = await setup()
    await p.sync.publish()
    const read = server.requests
    server.requests = async (o) => { const l = await read(o); await new Promise((r) => setTimeout(r, 20)); return l.map((x) => ({ ...x })) }
    const slow = p.sync.refresh(), yes = p.sync.answer(p.view.requests[0].id, 'accepted')
    await Promise.all([slow, yes])
    await p.sync.refresh()
    expect([p.rdv().length, (await p.status())[0][0]]).toEqual([1, 'accepted'])
  })
  it('surnom et petit mot : envoyés seulement s’ils changent', async () => {
    const server = memoryBackend(now), p = phone(server, { share: { ...owner, nickname: 'Momo', note: 'Coucou' } })
    let n = 0
    const set = server.setNote
    server.setNote = (o, x) => { n++; return set(o, x) }
    await p.sync.publish(); await p.sync.publish()
    p.data = { ...p.data, share: { ...p.data.share!, note: 'Salut' } }
    await p.sync.publish()
    expect([n, await server.get(owner.id)]).toMatchObject([2, { nickname: 'Momo', note: 'Salut' }])
  })
  it('accord impossible hors ligne : l’erreur remonte, rien n’entre dans l’agenda, la suite marche', async () => {
    const { server, p } = await setup()
    await p.sync.publish()
    const works = server.setStatus
    server.setStatus = async () => { throw new Error('serveur injoignable') }
    await expect(p.accept()).rejects.toThrow('injoignable')
    server.setStatus = works
    expect(p.rdv()).toEqual([])
    await p.accept()
    expect(p.rdv().length).toBe(1)
  })
})

describe('ouvrir et fermer', () => {
  it('changer de lien garde les RDV ; arrêter coupe le lien, le défi et les sondages', async () => {
    const { server, p } = await setup()
    await p.accept()
    await p.sync.rotate()
    const id = p.data.share!.id
    expect(await server.get(owner.id)).toBeNull()
    await p.sync.publish()
    expect([p.rdv().length, (await p.status())[0][0]]).toEqual([1, 'accepted'])
    await p.sync.disable()
    expect([p.data.share, p.view.requests, p.view.lastSync, p.rdv().length, await server.get(id)]).toEqual([undefined, [], undefined, 1, null])
  })
  it('défi : ouvrir crée le partage au besoin, fermer puis annuler renvoie tout', async () => {
    const server = memoryBackend(now), p = phone(server, {})
    expect(await p.sync.openDuel('2026-12-15')).toBe(true)
    const { id } = p.data.share!, open = async () => !!(await server.duel(id, ''))
    expect([await open(), p.data.challenge]).toEqual([true, { since: '2026-12-15' }])
    const before = p.data
    await p.sync.closeDuel()
    expect([await open(), p.data.challenge]).toEqual([false, undefined])
    p.data = before // « Annuler »
    await p.sync.publish()
    expect(await open()).toBe(true)
  })
  it('défi : aucun match à venir', async () => {
    const p = phone(memoryBackend(now), {}, [])
    expect([await p.sync.openDuel('2026-12-15'), p.data.share]).toEqual([false, undefined])
  })
})
