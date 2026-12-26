// Les objets lâchés sur la page : on les attrape, on les lance, on les touche, puis ils s'en vont tout seuls.
// La toile ne prend jamais le doigt : seul un doigt posé sur un objet est retenu, tout le reste va à la page dessous.
import { useEffect, useRef, useState } from 'react'
import { gone, kick, landed, launch, LAWS, LONGEST, split, step, throwSpeed, under, type Room, type Spot, type Toss, type Toy } from '../../toys'
import { calm, emojiStamp, hiddenNow, screenCanvas } from './takeover'

const STEP = 1 / 120, POP = 460 // s, ms
const RAINBOW = ['#ff4b4b', '#ff9d2e', '#ffe14a', '#4fd675', '#4aa8ff', '#a46bff']
interface Grab { t: Toy; dx: number; dy: number; path: (Spot & { t: number })[]; from: number; far: number }
interface Bit extends Spot { vx: number; vy: number; born: number; face: string; size: number }

export function Toys({ toss, home, onThud, onEnd }: {
  toss: Toss
  /** Où rentre la mascotte (`home`) : sa place, qui bouge avec la page */
  home?: () => DOMRect | undefined
  /** Premier choc avec le sol */
  onThud?: () => void
  /** Tout est parti ; `juggle` : nombre de jongles */
  onEnd: (count: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const call = useRef({ onEnd, onThud, home })
  useEffect(() => { call.current = { onEnd, onThud, home } })
  const [count, setCount] = useState(0)

  useEffect(() => {
    const kind = toss.kind, law = LAWS[kind], stay = toss.stay ?? law.stay, still = calm(), stamp = emojiStamp()
    const { x: c, w, h, dpr } = screenCanvas(canvas.current!)
    const room: Room = { w, top: 0, floor: h }
    const measure = () => { const k = hiddenNow(); room.top = k.top; room.floor = h - k.up }
    /** La bulle de texte arrive ou s'en va : ce qui est posé dessus monte ou tombe avec elle */
    const bubble = () => {
      const r = document.querySelector('.egg .snack')?.getBoundingClientRect(), was = room.ledge
      room.ledge = r && { left: r.left + 6, right: r.right - 6, top: r.top }
      if (was?.top !== room.ledge?.top || was?.left !== room.ledge?.left) (still ? settle : wake)()
    }
    measure()
    let toys = launch(toss, room), bits: Bit[] = [], raf = 0, last = 0, timer = 0, over = false, hits = 0, thud = false
    let mark = { at: 0, sum: 0 }, trail: Spot[] = [], flight: { t0: number; x: number; y: number; a: number } | undefined, dog: { x: number; out: boolean } | undefined
    const born = performance.now(), grabs = new Map<number, Grab>()
    let touched = born

    const finish = () => { if (!over) { over = true; call.current.onEnd(hits) } }
    const grab = (id: number, t: Toy, x: number, y: number, at: number) => { t.held = true; t.va = 0; grabs.set(id, { t, dx: x - t.x, dy: y - t.y, path: [{ x, y, t: at }], from: at, far: 0 }) }
    if (toss.hold && toys[0]) grab(toss.hold.id, toys[0], toss.hold.x, toss.hold.y, born)

    const paint = (now: number) => {
      c.clearRect(0, 0, w, h)
      if (kind === 'rainbow' && trail.length > 2) {
        c.lineCap = c.lineJoin = 'round'; c.lineWidth = 6
        RAINBOW.forEach((color, i) => { c.strokeStyle = color; c.beginPath(); trail.forEach((p, k) => (k ? c.lineTo(p.x, p.y + (i - 2.5) * 6) : c.moveTo(p.x, p.y + (i - 2.5) * 6))); c.stroke() })
      }
      for (const t of toys) {
        const s = stamp(t.face, t.r * 1.9), size = s.width / (Math.min(3, dpr * 1.25)), k = t.held ? 1.12 : 1
        c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(k, k); c.drawImage(s, -size / 2, -size / 2, size, size); c.restore()
      }
      if (dog) { const s = stamp('🐕', 58), size = s.width / Math.min(3, dpr * 1.25), hop = dog.out || toys[0]?.held ? 0 : Math.abs(Math.sin(now / 70)) * 7; c.drawImage(s, dog.x - size / 2, room.floor - size * 0.86 - hop, size, size) }
      bits = bits.filter((b) => now - b.born < POP)
      for (const b of bits) { const k = (now - b.born) / POP, s = stamp(b.face, b.size); c.globalAlpha = 1 - k * k; c.drawImage(s, b.x + b.vx * k - b.size / 2, b.y + b.vy * k + 90 * k * k - b.size / 2, b.size, b.size) }
      c.globalAlpha = 1
    }
    const burst = (t: Toy, face = t.face) => { if (!still) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + Math.random(), v = t.r * (1.6 + Math.random()); bits.push({ x: t.x, y: t.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: performance.now(), face, size: Math.max(10, t.r * 0.7) }) } }

    /** Le chien : il court vers l'os, attend si on le tient, l'emporte dès qu'il le touche */
    const fetch = (dt: number) => {
      const bone = toys[0]
      if (!dog || !bone) return
      if (dog.out) { dog.x -= 560 * dt; bone.x = dog.x - 24; bone.y = room.floor - 30; if (dog.x < -60) finish(); return }
      const far = bone.x - dog.x
      if (Math.abs(far) > 26) dog.x += Math.sign(far) * Math.min(Math.abs(far), 520 * dt)
      else if (!bone.held && bone.y > room.floor - bone.r - 30) { dog.out = true; bone.held = true; bone.a = 0 }
    }
    /** La mascotte rentre à sa place, d'où qu'elle soit */
    const fly = (now: number) => {
      const t = toys[0], r = call.current.home?.()
      if (!t || !flight || !r) return finish()
      const k = Math.min(1, (now - flight.t0) / 420), e = 1 - (1 - k) ** 3
      t.x = flight.x + (r.left + r.width / 2 - flight.x) * e; t.y = flight.y + (r.top + r.height / 2 - flight.y) * e - Math.sin(k * Math.PI) * 40; t.a = flight.a * (1 - e)
      if (k === 1) finish()
    }
    const goHome = () => { const t = toys[0]; if (t) { t.held = true; flight = { t0: performance.now(), x: t.x, y: t.y, a: Math.atan2(Math.sin(t.a), Math.cos(t.a)) } } }

    const advance = (dt: number) => {
      const falling = toys[0]?.vy ?? 0
      step(toys, room, law, dt)
      const t = toys[0]
      if (t && !thud && !t.held && landed(t, room) && falling > 60) { thud = true; if (toss.hurt) t.face = toss.hurt; call.current.onThud?.() }
      // La balle a touché le sol : la partie est finie
      if (kind === 'juggle' && hits && t && landed(t, room) && !room.open) { room.open = true; t.vy = -260 }
    }
    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - (last || now)) / 1000); last = now
      if (flight) fly(now)
      else {
        for (let left = dt; left > 0; left -= STEP) advance(Math.min(STEP, left))
        fetch(dt)
        if (kind === 'rainbow') { const t = toys[0]; trail = t && Math.hypot(t.vx, t.vy) > 160 ? [...trail, { x: t.x, y: t.y }].slice(-26) : trail.slice(2) }
        if (room.open) toys = toys.filter((t) => t.held || !gone(t, h))
        if (room.open && !toys.length && !bits.length) { c.clearRect(0, 0, w, h); return finish() }
      }
      if (over) return
      paint(now)
      if (!toys.length && !bits.length) return finish()
      // Au repos : on arrête de dessiner jusqu'au prochain doigt, ou jusqu'au départ
      if (now - mark.at > 300) {
        const sum = toys.reduce((s, t) => s + t.x * 1.7 + t.y, 0), rest = Math.abs(sum - mark.sum) < 1.5 && !grabs.size && !bits.length && !flight && !room.open && !dog && !trail.length
        mark = { at: now, sum }
        if (rest) { raf = 0; return }
      }
      raf = requestAnimationFrame(frame)
    }
    const wake = () => { if (!raf && !over && !still) { last = 0; mark = { at: performance.now(), sum: 0 }; raf = requestAnimationFrame(frame) } }
    /** Mouvement réduit : on calcule la chute sans la montrer, on n'affiche que le résultat */
    const settle = () => { for (let i = 0; i < 600 && toys.some((t) => !t.held); i++) advance(STEP); toys = toys.filter((t) => t.y > -t.r && t.y < h + t.r); paint(performance.now()); if (!toys.length) finish() }

    /** Personne n'y touche plus : tout le monde s'en va */
    const watch = () => {
      const now = performance.now()
      if (over) return
      bubble()
      // Le chien attend que l'os soit par terre
      if (kind === 'bone' && room.ledge && !dog) touched = now
      if ((now - touched > stay && !grabs.size) || now - born > LONGEST) {
        if (still) return finish()
        grabs.clear()
        if (kind === 'home') { if (!flight) goHome() }
        else if (kind === 'bone') dog ??= { x: w + 50, out: false }
        else if (!room.open) { room.open = true; toys.forEach((t) => { t.held = false }) }
        wake()
      }
      timer = window.setTimeout(watch, 120)
    }

    const tap = (t: Toy) => {
      if (kind === 'split') { const two = split(t); toys = toys.flatMap((x) => (x === t ? two : [x])); if (!two.length) burst(t, '✨') }
      else if (kind === 'pile' || kind === 'rise') { toys = toys.filter((x) => x !== t); burst(t) }
      else { t.vy = -620; t.va = (Math.random() - 0.5) * 12 }
    }
    const down = (e: PointerEvent) => {
      const t = toss.loose || room.open || flight || dog?.out ? undefined : under(toys, e.clientX, e.clientY, kind === 'juggle' ? 30 : 12)
      if (!t) return
      e.preventDefault(); e.stopPropagation()
      swallow = e.pointerType === 'mouse'
      touched = performance.now()
      if (kind === 'juggle') { hits++; setCount(hits); toys = toys.map((x) => (x === t ? kick(t, e.clientX) : x)) }
      else grab(e.pointerId, t, e.clientX, e.clientY, performance.now())
      wake()
    }
    const move = (e: PointerEvent) => {
      const g = grabs.get(e.pointerId)
      if (!g) return
      e.stopPropagation()
      const now = performance.now(), t = g.t
      touched = now
      g.far = Math.max(g.far, Math.hypot(e.clientX - g.path[0].x, e.clientY - g.path[0].y))
      g.path = [...g.path.filter((p) => now - p.t < 90), { x: e.clientX, y: e.clientY, t: now }]
      t.x = Math.max(t.r, Math.min(w - t.r, e.clientX - g.dx)); t.y = Math.max(room.top + t.r * 0.5, Math.min(room.floor - t.r, e.clientY - g.dy))
      Object.assign(t, throwSpeed(g.path))
      if (still) paint(now); else wake()
    }
    const up = (e: PointerEvent) => {
      const g = grabs.get(e.pointerId)
      if (!g) return
      e.stopPropagation(); grabs.delete(e.pointerId)
      const now = performance.now(), t = g.t, r = kind === 'home' ? call.current.home?.() : undefined
      touched = now; t.held = false
      const speed = throwSpeed([...g.path.filter((p) => now - p.t < 90), { x: e.clientX, y: e.clientY, t: now }])
      Object.assign(t, speed); t.va = speed.vx / t.r / 3
      if (g.far < 9 && now - g.from < 350) { t.vx = t.vy = 0; tap(t) }
      // Reposée à sa place : elle y rentre tout de suite
      else if (r && Math.hypot(t.x - r.left - r.width / 2, t.y - r.top - r.height / 2) < 70) { if (still) return finish(); goHome() }
      if (still) settle(); else wake()
    }
    let swallow = false
    /** Un doigt sur un objet ne fait ni défiler la page, ni toucher ce qu'il y a dessous */
    const hold = (e: TouchEvent) => { const p = e.changedTouches[0]; if (grabs.size || (!toss.loose && !room.open && under(toys, p.clientX, p.clientY, kind === 'juggle' ? 30 : 12))) { caught = true; e.preventDefault(); e.stopPropagation() } }
    let caught = !!toss.hold
    const drag = (e: TouchEvent) => { if (grabs.size || caught) { if (e.cancelable) e.preventDefault(); e.stopPropagation() } }
    const release = (e: TouchEvent) => { if (caught) { e.stopPropagation(); if (!e.touches.length) caught = false } }
    const click = (e: MouseEvent) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation() } }
    // Faire défiler la page secoue ce qui est posé dessus
    let from = scrollY
    const shake = () => { const d = scrollY - from; from = scrollY; if (law.g < 0 || Math.abs(d) < 3) return; for (const t of toys) if (!t.held && t.y > room.floor - t.r * 5) t.vy -= Math.min(420, Math.abs(d) * 9) * (0.5 + Math.random() * 0.5); wake() }
    const resize = () => { measure(); wake() }

    const on = { capture: true, passive: false } as const
    addEventListener('pointerdown', down, on); addEventListener('pointermove', move, on); addEventListener('pointerup', up, on); addEventListener('pointercancel', up, on)
    addEventListener('touchstart', hold, on); addEventListener('touchmove', drag, on); addEventListener('touchend', release, on); addEventListener('touchcancel', release, on)
    addEventListener('click', click, on); addEventListener('scroll', shake, { passive: true }); window.visualViewport?.addEventListener('resize', resize)
    bubble()
    if (still) settle(); else wake()
    timer = window.setTimeout(watch, 30)
    return () => {
      over = true; cancelAnimationFrame(raf); clearTimeout(timer)
      removeEventListener('pointerdown', down, on); removeEventListener('pointermove', move, on); removeEventListener('pointerup', up, on); removeEventListener('pointercancel', up, on)
      removeEventListener('touchstart', hold, on); removeEventListener('touchmove', drag, on); removeEventListener('touchend', release, on); removeEventListener('touchcancel', release, on)
      removeEventListener('click', click, on); removeEventListener('scroll', shake); window.visualViewport?.removeEventListener('resize', resize)
    }
  }, [toss])

  return (
    <>
      <canvas ref={canvas} className="toys" aria-hidden="true" />
      {toss.kind === 'juggle' && count > 0 && <b className="tally" key={count} aria-hidden="true">{count}</b>}
    </>
  )
}
