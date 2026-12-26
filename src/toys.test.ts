// Les objets qu'on lance sur la page partagée : ils tombent, s'arrêtent, s'attrapent, et finissent par partir.
import { describe, expect, it } from 'vitest'
import { gone, kick, landed, launch, LAWS, split, step, throwSpeed, under, type Room, type Toy } from './toys'

const room: Room = { w: 390, top: 0, floor: 800 }
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const run = (toys: Toy[], r: Room, law: (typeof LAWS)[keyof typeof LAWS], seconds: number) => { for (let i = 0; i < seconds * 120; i++) step(toys, r, law, 1 / 120); return toys }

describe('objets', () => {
  it('trente objets finissent en tas, dans l’écran, sans bouger', () => {
    const toys = run(launch({ kind: 'pile', faces: ['🙂'], n: 30 }, room, dice()), room, LAWS.pile, 5), before = toys.map((t) => ({ ...t }))
    for (const t of toys) { expect(t.x).toBeGreaterThanOrEqual(t.r - 1); expect(t.x).toBeLessThanOrEqual(room.w - t.r + 1); expect(t.y).toBeLessThanOrEqual(room.floor - t.r + 1); expect(t.y).toBeGreaterThan(500) }
    run(toys, room, LAWS.pile, 0.3)
    toys.forEach((t, i) => expect(Math.hypot(t.x - before[i].x, t.y - before[i].y)).toBeLessThan(2))
    // Empilés, pas les uns dans les autres
    toys.forEach((a, i) => toys.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.75)))
  })
  it('les ballons montent et restent sous le plafond ; plafond ouvert, ils s’envolent', () => {
    const toys = run(launch({ kind: 'rise', faces: ['💖'], n: 9 }, room, dice()), room, LAWS.rise, 9)
    for (const t of toys) { expect(t.y).toBeGreaterThanOrEqual(t.r - 1); expect(t.y).toBeLessThan(200) }
    run(toys, { ...room, open: true }, LAWS.rise, 3)
    expect(toys.every((t) => gone(t, 844))).toBe(true)
  })
  it('la bulle de texte porte ce qui tombe dessus ; partie, tout descend au sol', () => {
    const ledge = { left: 90, right: 300, top: 730 }, toys = run([200, 210, 195].map((x, i) => ({ id: i, face: '🟤', x, y: 100 + i * 60, vx: 0, vy: 0, a: 0, va: 0, r: 16 })), { ...room, ledge }, LAWS.pile, 4)
    for (const t of toys) { expect(landed(t, { ...room, ledge }) || t.y < ledge.top).toBe(true); expect(t.x > ledge.left && t.x < ledge.right && t.y > ledge.top).toBe(false) }
    expect(toys.some((t) => t.y < ledge.top)).toBe(true)
    run(toys, room, LAWS.pile, 3)
    expect(toys.every((t) => t.y > ledge.top)).toBe(true)
    // Elle apparaît sous un objet déjà par terre : il se retrouve dessus, pas coincé derrière
    const under = run([{ id: 9, face: '🟤', x: 200, y: 784, vx: 0, vy: 0, a: 0, va: 0, r: 16 }], { ...room, ledge }, LAWS.pile, 2)[0]
    expect(under.y).toBeLessThanOrEqual(ledge.top - 15)
  })
  it('sol ouvert, le tas s’en va', () => {
    const toys = run(launch({ kind: 'pile', faces: ['🙂'], n: 12 }, room, dice()), room, LAWS.pile, 3)
    expect(toys.some((t) => gone(t, 844))).toBe(false)
    run(toys, { ...room, open: true }, LAWS.pile, 1.5)
    expect(toys.every((t) => gone(t, 844))).toBe(true)
  })
  it('un objet tenu ne bouge pas, et pousse les autres', () => {
    const [a, b] = launch({ kind: 'pile', faces: ['🙂', '🙂'], size: 20 }, room, dice())
    Object.assign(a, { x: 100, y: 400, held: true, vx: 900, vy: 0 }); Object.assign(b, { x: 130, y: 400, vx: 0, vy: 0 })
    step([a, b], room, LAWS.pile, 1 / 120)
    expect([a.x, a.y]).toEqual([100, 400])
    expect(b.vx).toBeGreaterThan(300)
  })
  it('deux objets au même endroit se séparent', () => {
    const toys = launch({ kind: 'pile', faces: ['🙂', '🙂'], at: [{ x: 100, y: 780 }] }, room, dice())
    toys.forEach((t) => Object.assign(t, { x: 100, y: 780, vx: 0, vy: 0 }))
    run(toys, room, LAWS.pile, 1)
    expect(Math.hypot(toys[0].x - toys[1].x, toys[0].y - toys[1].y)).toBeGreaterThan(30)
  })
  it('le doigt prend celui du dessus, avec un peu de marge', () => {
    const [a, b] = launch({ kind: 'pile', faces: ['1', '2'], size: 20 }, room, dice())
    Object.assign(a, { x: 100, y: 100 }); Object.assign(b, { x: 110, y: 100 })
    expect(under([a, b], 105, 100)?.face).toBe('2')
    expect(under([a, b], 100 - a.r - 8, 100)?.face).toBe('1')
    expect(under([a, b], 200, 200)).toBeUndefined()
  })
  it('lancer : la vitesse du geste, plafonnée ; doigt immobile ou simple appui, rien', () => {
    expect(throwSpeed([{ x: 0, y: 0, t: 0 }, { x: 30, y: -60, t: 60 }])).toEqual({ vx: 500, vy: -1000 })
    const fast = throwSpeed([{ x: 0, y: 0, t: 0 }, { x: 0, y: -900, t: 50 }])
    expect(Math.hypot(fast.vx, fast.vy)).toBeCloseTo(2600)
    expect(throwSpeed([{ x: 5, y: 5, t: 0 }])).toEqual({ vx: 0, vy: 0 })
    expect(throwSpeed([])).toEqual({ vx: 0, vy: 0 })
  })
  it('la balle repart vers le haut, du côté opposé au doigt', () => {
    const [ball] = launch({ kind: 'juggle', faces: ['⚽'], size: 34 }, room, dice())
    expect(kick(ball, ball.x - 10)).toMatchObject({ vy: -780 })
    expect(kick(ball, ball.x - 10).vx).toBeGreaterThan(0)
    expect(kick(ball, ball.x + 10).vx).toBeLessThan(0)
  })
  it('une poupée en cache deux plus petites, jusqu’à la dernière', () => {
    let toys = launch({ kind: 'split', faces: ['🪆'], size: 34 }, room, dice()), rounds = 0
    while (toys.length && rounds < 10) { toys = toys.flatMap(split); rounds++ }
    expect(rounds).toBe(3)
  })
  it('dans la main dès le départ : à l’endroit du doigt', () => {
    expect(launch({ kind: 'home', faces: ['🙂'], hold: { id: 1, x: 42, y: 77 } }, room, dice())[0]).toMatchObject({ x: 42, y: 77, vx: 0, vy: 0 })
  })
})
