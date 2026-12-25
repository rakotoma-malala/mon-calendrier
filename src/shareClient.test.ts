import { describe, expect, it } from 'vitest'
import { memoryBackend, toCancel, toMove, toUnbook } from './shareClient'

const now = () => new Date('2026-12-15T12:00:00Z')
const owner = { id: 'lien-aaaaaaaaaaaaaaaa', owner: 'cle-bbbbbbbbbbbbbbbbbb' }
const slot = (h: number, name = 'Sam') => ({ name, motif: 'café', message: '', start: `2026-12-18T${h}:00:00.000Z`, end: `2026-12-18T${h + 1}:00:00.000Z` })

describe('client de partage (serveur en mémoire)', () => {
  it('parcours : publier → demander → grisé pour les autres → accepter → « acceptée »', async () => {
    const b = memoryBackend(now)
    await b.publish(owner, [{ s: '2026-12-18T08:00:00.000Z', e: '2026-12-18T17:00:00.000Z', k: 'busy' }])
    const id = await b.request(owner.id, 'visiteur-sam-xxxxxxxx', slot(18))
    const vue = await b.get(owner.id)
    expect(vue!.slots.map((s) => s.k)).toEqual(['busy', 'pending'])
    expect(JSON.stringify(vue)).not.toMatch(/Sam|café/)
    expect((await b.requests(owner)).map((r) => r.name)).toEqual(['Sam'])
    await b.setStatus(owner, id, 'accepted')
    expect((await b.mine(owner.id, 'visiteur-sam-xxxxxxxx'))[0].status).toBe('accepted')
    expect(await b.mine(owner.id, 'visiteur-lea-yyyyyyyy')).toEqual([])
  })
  it('intrus, lien changé, limites, retrait', async () => {
    const b = memoryBackend(now)
    await b.publish(owner, [])
    await expect(b.publish({ ...owner, owner: 'intrus-zzzzzzzzzzzzzz' }, [])).rejects.toThrow('non autorisé')
    await expect(b.requests({ ...owner, owner: 'intrus-zzzzzzzzzzzzzz' })).rejects.toThrow()
    await expect(b.request(owner.id, 'v-1111111111111111', { ...slot(10), start: '2027-02-01T10:00:00Z', end: '2027-02-01T11:00:00Z' })).rejects.toThrow('4 prochaines')
    for (const h of [10, 11, 12]) await b.request(owner.id, 'v-1111111111111111', slot(h, 'sam'))
    await expect(b.request(owner.id, 'v-1111111111111111', slot(13, 'SAM '))).rejects.toThrow('trop de demandes')
    const [first] = await b.mine(owner.id, 'v-1111111111111111')
    await b.withdraw(owner.id, 'autre-2222222222222222', first.id) // pas la sienne : sans effet
    await b.withdraw(owner.id, 'v-1111111111111111', first.id)
    expect((await b.mine(owner.id, 'v-1111111111111111'))[0].status).toBe('withdrawn')
    await b.rotate(owner, 'nouveau-cccccccccccccccc')
    expect(await b.get(owner.id)).toBeNull()
    expect((await b.requests({ ...owner, id: 'nouveau-cccccccccccccccc' })).length).toBe(3)
  })
})

describe('annulation automatique', () => {
  const reqs = [{ id: 'a', status: 'accepted' as const }, { id: 'b', status: 'accepted' as const }, { id: 'c', status: 'pending' as const }]
  it('seuls les RDV acceptés sans événement sont annulés', () => {
    expect(toCancel(reqs, [{ rdv: 'a' }, {}])).toEqual(['b'])
  })
  it('après import : les événements gardent leur lien, rien n’est annulé', () => {
    expect(toCancel(reqs, [{ rdv: 'a' }, { rdv: 'b' }])).toEqual([])
  })
})

describe('RDV déplacé dans Paddock', () => {
  const r = { id: 'a', status: 'accepted' as const, start_at: '2026-12-18T18:00:00.000Z', end_at: '2026-12-18T19:00:00.000Z' }
  it('envoie le nouvel horaire seulement s’il a changé', () => {
    expect(toMove([r], [{ rdv: 'a', start: r.start_at, end: r.end_at }])).toEqual([])
    expect(toMove([r], [{ rdv: 'a', start: '2026-12-19T10:00:00.000Z', end: '2026-12-19T11:00:00.000Z' }]))
      .toEqual([{ id: 'a', start: '2026-12-19T10:00:00.000Z', end: '2026-12-19T11:00:00.000Z' }])
    expect(toMove([{ ...r, status: 'pending' }], [{ rdv: 'a', start: '2026-12-19T10:00:00.000Z', end: '2026-12-19T11:00:00.000Z' }])).toEqual([])
  })
  it('la personne voit le nouvel horaire et « modifié »', async () => {
    const b = memoryBackend(now)
    await b.publish(owner, [])
    const id = await b.request(owner.id, 'visiteur-sam-xxxxxxxx', slot(18))
    await b.move(owner, id, '2026-12-19T10:00:00.000Z', '2026-12-19T11:00:00.000Z')
    expect((await b.mine(owner.id, 'visiteur-sam-xxxxxxxx'))[0].moved).toBe(false)
    await b.setStatus(owner, id, 'accepted')
    await b.move(owner, id, '2026-12-19T10:00:00.000Z', '2026-12-19T11:00:00.000Z')
    expect((await b.mine(owner.id, 'visiteur-sam-xxxxxxxx'))[0]).toMatchObject({ moved: true, start_at: '2026-12-19T10:00:00.000Z' })
  })
})

describe('modifier sa demande', () => {
  it('jour et heures changés ; acceptée → repasse en attente et sort de l’agenda de Mololo ; un autre visiteur ne peut pas', async () => {
    const b = memoryBackend(now)
    await b.publish(owner, [])
    const id = await b.request(owner.id, 'visiteur-sam-xxxxxxxx', slot(18))
    await b.setStatus(owner, id, 'accepted')
    await expect(b.edit(owner.id, 'visiteur-lea-yyyyyyyy', id, { motif: 'x', message: '', start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T11:00:00.000Z' })).rejects.toThrow('non modifiable')
    await b.edit(owner.id, 'visiteur-sam-xxxxxxxx', id, { motif: 'ciné', message: 'plutôt dimanche', start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T12:00:00.000Z' })
    const [r] = await b.requests(owner)
    expect(r).toMatchObject({ status: 'pending', edited: true, motif: 'ciné', start_at: '2026-12-20T10:00:00.000Z' })
    expect((await b.mine(owner.id, 'visiteur-sam-xxxxxxxx'))[0].message).toBe('plutôt dimanche')
    expect(toUnbook([r], [{ id: 'ev1', rdv: id }, { id: 'ev2' }])).toEqual(['ev1'])
  })
  it('une demande refusée ne se modifie pas', async () => {
    const b = memoryBackend(now)
    await b.publish(owner, [])
    const id = await b.request(owner.id, 'visiteur-sam-xxxxxxxx', slot(18))
    await b.setStatus(owner, id, 'refused')
    await expect(b.edit(owner.id, 'visiteur-sam-xxxxxxxx', id, { motif: '', message: '', start: '2026-12-20T10:00:00.000Z', end: '2026-12-20T11:00:00.000Z' })).rejects.toThrow('non modifiable')
  })
})

describe('défi pronos', () => {
  const sam = 'visiteur-sam-xxxxxxxx', lea = 'visiteur-lea-yyyyyyyy'
  const futur = { id: 'futur', title: 'PSG – OM', start: '2026-12-18T20:00:00.000Z', pick: [3, 1] as [number, number], result: null }
  const passe = { id: 'passe', title: 'PSG – Lyon', start: '2026-12-14T20:00:00.000Z', pick: [2, 0] as [number, number], result: [2, 1] as [number, number] }
  it('mon prono reste caché avant de jouer, on joue une fois, les autres restent cachés jusqu’au match', async () => {
    let t = '2026-12-15T12:00:00Z'
    const b = memoryBackend(() => new Date(t))
    await b.publish(owner, [])
    expect(await b.duel(owner.id, sam)).toBeNull()
    await expect(b.setDuel({ ...owner, owner: 'intrus-zzzzzzzzzzzzzz' }, [])).rejects.toThrow('non autorisé')
    await b.setDuel(owner, [passe, futur])
    expect((await b.get(owner.id))!.duel).toBe(true)
    const see = async (who: string) => { const v = (await b.duel(owner.id, who))!; return [v.matches.map((m) => m.pick), v.matches[1].count, v.picks.length] }
    expect(await see(sam)).toEqual([[[2, 0], null], 0, 0])
    await expect(b.playDuel(owner.id, sam, 'Sam', 'passe', [1, 0])).rejects.toThrow('trop tard')
    await expect(b.playDuel(owner.id, sam, ' ', 'futur', [1, 0])).rejects.toThrow('prénom')
    await b.playDuel(owner.id, sam, 'Sam', 'futur', [1, 0])
    await expect(b.playDuel(owner.id, sam, 'Sam', 'futur', [3, 1])).rejects.toThrow('déjà joué')
    expect([await see(sam), await see(lea), await see('')]).toEqual([[[[2, 0], [3, 1]], 1, 1], [[[2, 0], null], 1, 0], [[[2, 0], null], 1, 0]])
    t = '2026-12-18T20:00:01Z'
    expect(await see(lea)).toEqual([[[2, 0], [3, 1]], 1, 1])
  })
})

describe('sondage de dates', () => {
  it('voter, changer d’avis, date retenue, lien de partage changé', async () => {
    const b = memoryBackend(now), slots = [18, 19, 20].map((d) => ({ start: `2026-12-${d}T19:00:00.000Z`, end: `2026-12-${d}T21:00:00.000Z` }))
    await b.publish(owner, [])
    await expect(b.openPoll(owner, { id: 'sondage-dddddddddddd', title: 'Resto', slots: slots.slice(0, 1) })).rejects.toThrow('entre 2 et 5')
    await b.openPoll(owner, { id: 'sondage-dddddddddddd', title: ' Resto ', slots })
    await b.votePoll('sondage-dddddddddddd', 'visiteur-sam-xxxxxxxx', 'Sam', [0, 2, 2])
    await b.votePoll('sondage-dddddddddddd', 'visiteur-sam-xxxxxxxx', 'Sam', [1])
    await expect(b.votePoll('sondage-dddddddddddd', 'visiteur-sam-xxxxxxxx', 'Sam', [3])).rejects.toThrow('date inconnue')
    expect(await b.poll('sondage-dddddddddddd', '')).toMatchObject({ title: 'Resto', chosen: undefined, votes: [{ n: 'Sam', s: [1], me: false }] })
    await b.rotate(owner, 'nouveau-cccccccccccccccc')
    await b.closePoll({ ...owner, id: 'nouveau-cccccccccccccccc' }, 'sondage-dddddddddddd', 1)
    await expect(b.votePoll('sondage-dddddddddddd', 'visiteur-lea-yyyyyyyy', 'Léa', [0])).rejects.toThrow('déjà choisie')
    await b.dropPoll({ ...owner, id: 'nouveau-cccccccccccccccc' }, 'sondage-dddddddddddd')
    expect(await b.poll('sondage-dddddddddddd', '')).toBeNull()
  })
})
