// Règles des scènes plein écran de la page partagée.
import { describe, expect, it } from 'vitest'
import { SCENES, SECRETS, TRICKS, typed, withReaction, wordEgg } from './fun'
import { aim, award, biteLine, captchas, catchChance, caught, chatter, clutchVerdict, crawl, credits, dish, dive, drive, driveVerdict, FIELD, gear, goalsVerdict, HIDE, makeWish, meals, newSnake, nextSpot, pace, PITY, QUEUE, queueAt, queueLine, shoot, SHOTS, slice, sold, starsLeft, TOP_SPEED, wildTurn, withClutch, withGoals, withSnake, withWish, type Snake, type Wild } from './games'

describe('scènes plein écran', () => {
  it('les mots, au pluriel et avec accent ; jamais un mot qui leur ressemble', () => {
    const id = (t: string) => wordEgg(t, 'Mololo')?.id
    expect(['on monte un Lego ?', 'des légos', 'Genshin ce soir', 'un pénalty', 'penalties', 'ton parfum'].map(id)).toEqual(['lego', 'lego', 'voeu', 'penalty', 'penalty', 'brume'])
    expect(['Legolas', 'allegro', 'une pénalité', 'un nez'].map(id)).toEqual([undefined, undefined, undefined, undefined])
  })
  it('plusieurs mots magiques : le dernier tapé l’emporte, dans les deux sens', () => {
    expect(wordEgg('vroum, puis un lego', 'Mololo')?.id).toBe('lego')
    expect(wordEgg('un lego, puis vroum', 'Mololo')?.id).toBe('vroum')
  })
  it('les lignes ajoutées au petit mot ne déclenchent rien et se remplacent chacune la leur', () => {
    const lots = [0.01, 0.1, 0.9].flatMap((r) => Array.from({ length: 40 }, () => makeWish(0, 'Mololo', () => r)))
    for (const w of lots) expect([w.lot, typed(withWish(withGoals('', 5), w))]).toEqual([w.lot, ''])
    expect(typed(withSnake(withClutch('Salut', 2840), 12))).toBe('Salut')
    expect(withSnake(withClutch('Salut', 2840), 12)).toBe('Salut\n🎯 Mon clutch : un contre cinq en 2,84 s\n🐍 Mon serpent : 12 repas')
    const a = withGoals(withReaction('Salut', 196), 3)
    expect(a).toBe('Salut\n🚦 Mon départ : 0,196 s\n🥅 Mes tirs au but : 3 sur 5')
    expect(withGoals(a, 5)).toBe('Salut\n🚦 Mon départ : 0,196 s\n🥅 Mes tirs au but : 5 sur 5')
    expect(withGoals('x'.repeat(500), 2)).toHaveLength(500)
    expect(SCENES.every((id) => SECRETS[id].word)).toBe(true)
  })
  it('tir : le ballon suit le doigt, la vitesse le lève ; un geste vers le bas ne tire pas', () => {
    expect(aim(0, 200, 200, 2)).toMatchObject({ x: 0 })
    expect(aim(-60, 200, 200, 2)!.x).toBeCloseTo(-0.6)
    expect(aim(0, 200, 100, 2)!.y).toBeGreaterThan(aim(0, 200, 300, 2)!.y)
    expect(aim(0, 300, 40, 2)!.y).toBeGreaterThan(1)
    expect(aim(80, -50, 200, 2)).toBeNull()
  })
  it('gardien : arrête de son côté, jamais la lucarne ; dehors et poteau ne sont pas des buts', () => {
    expect(shoot({ x: -0.5, y: 0.4 }, -1)).toBe('saved')
    expect(shoot({ x: -0.5, y: 0.4 }, 1)).toBe('goal')
    expect(shoot({ x: 0.9, y: 0.9 }, 1)).toBe('goal')
    expect(shoot({ x: 0, y: 0.4 }, 0)).toBe('saved')
    expect(shoot({ x: 0, y: 0.4 }, 1)).toBe('goal')
    expect(shoot({ x: 1, y: 0.4 }, 0)).toBe('post')
    expect(shoot({ x: 0, y: 1.4 }, 1)).toBe('out')
    expect([dive({ x: 0.7, y: 0 }, () => 0.1), dive({ x: 0.7, y: 0 }, () => 0.5), dive(undefined, () => 0.99)]).toEqual([1, 0, 1])
    expect(Array.from({ length: SHOTS + 1 }, (_, n) => !!goalsVerdict(n)).every(Boolean)).toBe(true)
  })
  it('vœu : trois raretés, et un 5 étoiles garanti au 40e', () => {
    expect([0.01, 0.1, 0.9].map((r) => makeWish(0, 'Mololo', () => r).stars)).toEqual([5, 4, 3])
    expect(makeWish(PITY - 2, 'Mololo', () => 0.9).stars).toBe(3)
    expect(makeWish(PITY - 1, 'Mololo', () => 0.9).stars).toBe(5)
  })
  it('captcha : trois grilles de neuf, au nom de la maison', () => {
    const all = captchas('Mololo')
    expect(all.map((c) => c.tiles.length)).toEqual([9, 9, 9])
    expect(all[0].ask).toMatch(/Mololo est à l’heure/)
  })
  it('générique : écrit avec la demande, et complet même quand elle est vide', () => {
    const c = credits({ nick: 'Mololo', name: ' Sam ', motif: '🏎️ GP / course', when: 'samedi 2 janvier, 16 h' })
    expect(c.title).toBe('GP / course')
    expect(c.roles).toContainEqual(['Dans le rôle de la personne en retard', 'Sam'])
    expect(c.roles).toContainEqual(['Décors', 'samedi 2 janvier, 16 h'])
    expect(credits({ nick: 'Mololo', name: '', motif: '' })).toMatchObject({ title: 'Sans titre' })
  })
  it('file du drop : elle ne remonte jamais, et finit à la première place', () => {
    const all = Array.from({ length: 101 }, (_, i) => queueAt(i / 100))
    expect([all[0], all[100]]).toEqual([QUEUE, 1])
    expect(all.every((n, i) => !i || n <= all[i - 1])).toBe(true)
    expect(new Set(all.map(queueLine)).size).toBe(5)
  })
  it('chat : de plus en plus vite, fini avant que la page le coupe', () => {
    const all = chatter('Mololo', ''), gaps = all.slice(1).map((l, i) => l.at - all[i].at)
    expect(gaps.every((g, i) => !i || g <= gaps[i - 1])).toBe(true)
    expect(all.at(-1)!.at).toBeLessThan(TRICKS.chat - 1500)
    expect(all.filter((l) => l.me).every((l) => l.who === 'Toi')).toBe(true)
  })
  it('clutch : les cibles se suivent sans se coller', () => {
    let k = 3
    const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647
    let last = nextSpot(undefined, rnd)
    for (let i = 0; i < 50; i++) { const s = nextSpot(last, rnd); expect(Math.hypot(s.x - last.x, s.y - last.y)).toBeGreaterThan(0.42); last = s }
    expect(new Set([1000, 2000, 3000, 4000, 9000].map(clutchVerdict)).size).toBe(5)
  })
  it('serpent : mange, grandit, traverse les bords, ignore le demi-tour, meurt en se mordant', () => {
    const s: Snake = { ...newSnake(() => 0), meal: [8, 8] }
    const fed = crawl(s, undefined, () => 0)
    expect([meals(s), meals(fed), fed.body[0]]).toEqual([0, 1, [8, 8]])
    expect(fed.body).not.toContainEqual(fed.meal)
    expect(crawl({ ...s, meal: [0, 0] }, 'left').body[0]).toEqual([8, 8])
    let far: Snake = { ...s, meal: [0, 0] }
    for (let i = 0; i < FIELD.w; i++) far = crawl(far)
    expect([far.dead, far.body[0]]).toEqual([false, s.body[0]])
    const long: Snake = { body: [[5, 5], [4, 5], [4, 6], [5, 6], [6, 6], [6, 5]], heading: 'right', meal: [0, 0], dead: false }
    expect(crawl(long, 'down').dead).toBe(true)
    expect(pace(0)).toBeGreaterThan(pace(10))
    expect(pace(99)).toBe(80)
  })
  it('rencontre sauvage : la flemme baisse, la balle marche mieux ; insister empire', () => {
    const w = { lazy: 100, caught: false }
    expect(wildTurn(w, 'cafe', 'Mololo', () => 0.5).next.lazy).toBeLessThan(75)
    expect(wildTurn({ ...w, lazy: 50 }, 'insister', 'Mololo', () => 0.5).next.lazy).toBe(62)
    expect(catchChance(4)).toBeGreaterThan(0.9)
    expect(wildTurn({ ...w, lazy: 10 }, 'balle', 'Mololo', () => 0.5)).toMatchObject({ next: { caught: true }, shakes: 3 })
    expect(wildTurn(w, 'balle', 'Mololo', () => 0.5)).toMatchObject({ next: { caught: false }, shakes: 1 })
    let low: Wild = w
    for (let i = 0; i < 20; i++) low = wildTurn(low, 'cafe', 'Mololo', () => 0.5).next
    expect(low.lazy).toBe(4)
  })
})

describe('petits jeux', () => {
  it('recherché : une étoile de moins par temps sans toucher, puis on l’a perdu de vue', () => {
    expect([0, HIDE - 1, HIDE, HIDE * 3, HIDE * 5, HIDE * 50].map(starsLeft)).toEqual([5, 5, 4, 2, 0, 0])
    expect([caught(8, 1000), caught(9, 1000), caught(0, 19000)]).toEqual([false, true, true])
  })
  it('disque : or, platine, diamant, dans cet ordre', () => {
    expect([sold(0), award(sold(11))?.id, award(sold(12))?.id, award(sold(17))?.id, award(sold(38))?.id]).toEqual([0, undefined, 'or', 'platine', 'diamant'])
  })
  it('ligne droite : la vitesse de pointe s’atteint pied au plancher, et retombe à zéro', () => {
    let v = 0, t = 0
    while (v < TOP_SPEED && t < 20) { v = drive(v, true, 1 / 60); t += 1 / 60 }
    expect(v).toBe(TOP_SPEED)
    expect(t).toBeLessThan(9)
    for (let i = 0; i < 600; i++) v = drive(v, false, 1 / 60)
    expect(v).toBe(0)
    expect([gear(0), gear(20), gear(TOP_SPEED)]).toEqual(['N', '1', '8'])
    expect(new Set([0, 100, 200, 320, TOP_SPEED].map(driveVerdict)).size).toBe(5)
  })
  it('roue : la part sous la flèche, dans les deux sens et après plusieurs tours', () => {
    expect([0, -1, -59, -61, 1, 359, -360 * 4 - 61].map((a) => slice(a, 6))).toEqual([0, 0, 0, 1, 5, 0, 1])
    for (let a = -900; a < 900; a += 7) { expect(slice(a, 4)).toBeGreaterThanOrEqual(0); expect(slice(a, 4)).toBeLessThan(4) }
  })
  it('repas : le dernier plat cité est servi', () => {
    expect([dish('un Kebab'), dish('kebab, ou plutôt TACOS'), dish('sushi'), dish('')]).toEqual(['🥙', '🌮', '🍣', '🥙'])
    expect(new Set([1, 0.6, 0.3, 0.1].map(biteLine)).size).toBe(4)
  })
})
