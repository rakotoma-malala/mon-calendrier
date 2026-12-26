// ---------------------------------------------------------------------------
// La mise en scène : relie une scène (`scene.ts`), la page qui défile et le doigt au moteur (`engine.ts`), et décide quand dessiner.
// Batterie : le décor bouge quelques secondes, l'eau se calme, puis plus rien n'est calculé jusqu'au prochain geste.
// Seule exception, la dernière heure avant un événement : une image par seconde, pour le compte à rebours.
// ---------------------------------------------------------------------------
import { createEngine, type Engine } from './engine'
import { skyState, type Inks, type Weather } from './palette'
import { rgb } from '../color'
import { LOTS } from './city'
import type { ObjectId } from './meshes'
import type { Phase } from '../sky'
import { wordOf, type Scene, type Word } from './scene'

export const WORD_FONT = 'Jost'
const font = (z: number) => `300 ${z}px ${WORD_FONT}, Futura, sans-serif`
/** Combien de temps ça bouge après un geste, en ms */
const LIVELY: Record<Scene['kind'], number> = { objet: 9000, section: 9000, ville: 3400, ciel: 2000 }
/** Défilement sur lequel l'écran s'assombrit (ou blanchit, sous la neige) derrière le texte */
const VEIL = 220

export interface CityPlace { /** Une unité du plan, en points */ unit: number; at: Record<string, [number, number]> }
export interface Stage {
  show: (s: Scene) => void
  sky: (phase: Phase, weather: Weather, inks: Inks) => void
  thumbnail: (o: ObjectId) => Promise<string>
  press: (lot?: string) => void
  destroy: () => void
}

/** `null` : pas de 3D sur ce téléphone. `onCity` : où écrire le nom des quartiers ; `onLost` : l'iPhone a repris la carte graphique */
export function createStage(canvas: HTMLCanvasElement, { onCity, onLost }: { onCity: (p: CityPlace) => void; onLost: () => void }): Stage | null {
  let engine: Engine | null = null
  try { engine = createEngine(canvas) } catch (e) { console.warn('décor', e) }
  if (!engine) return null
  const m = engine, still = matchMedia('(prefers-reduced-motion: reduce)'), abort = new AbortController(), on = { signal: abort.signal }
  let scene: Scene | undefined, from: string | undefined, phase: Phase = 'jour', weather: Weather = 'clair', inks: Inks | undefined
  let end = 0, brisk = 0, running = false, before = 0, seen = 0, slow = 0, density = 2, dead = false, asked = 0
  let scrolled = -1, placed = ''

  // ---- dessiner
  const place = () => {
    if (scene?.kind !== 'ville' || !m.cityReady()) return
    const a = m.project([0, 0]), unit = (m.project([1, 1])[0] - a[0]) / Math.SQRT2, key = [...a, unit].map((v) => v.toFixed(1)).join()
    if (key === placed || !(unit > 0)) return
    placed = key
    // Le nom au coin de la rue, devant son quartier
    onCity({ unit, at: Object.fromEntries(Object.entries(LOTS).map(([n, l]) => [n, m.project([l[0] + 1.42, l[1] - 1.42])])) })
  }
  const image = (t: number) => { m.frame(t); place(); canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1); canvas.classList.add('ready') }
  /** « Réduire les animations » : tout est déjà en place */
  const freeze = () => { m.setPace(0); m.jump(); const t = performance.now(); image(t); image(t + 16) }
  const refresh = () => { if (dead) return; if (still.matches) freeze(); else wake(1200) }
  function wake(ms = scene ? LIVELY[scene.kind] : 2000) {
    if (dead || document.hidden) return
    if (still.matches) return freeze()
    const t = performance.now()
    end = Math.max(scene?.kind === 'ville' ? 0 : end, t + ms)
    brisk = Math.max(brisk, t + Math.min(ms, 1700))
    if (!running) { running = true; requestAnimationFrame(loop) }
  }
  function loop(t: number) {
    if (dead || document.hidden || still.matches || (t > end + 1600 && m.settled())) { running = false; return }
    requestAnimationFrame(loop)
    // L'eau seule : une image sur deux suffit
    if (t > brisk && t - before < 30 && m.settled()) return
    const d = t - before
    before = t
    m.setPace(t < end ? Math.min(1, m.pace() + .06) : Math.max(0, 1 - (t - end) / 1500) ** 2)
    image(t)
    // Téléphone qui peine : moins de points par image
    if (t < brisk && d < 200) {
      seen++
      if (d > 27) slow++
      if (seen > 70) { if (slow > 40 && density > 1) { density -= .5; m.resize(density) } seen = slow = 0 }
    }
  }

  // ---- la scène
  const word = (): Word | undefined => (scene?.kind === 'objet' || scene?.kind === 'section' ? scene.word : undefined)
  function scroll() {
    const s = Math.round(scene?.kind === 'ciel' ? 0 : Math.min(window.scrollY, innerHeight * 1.1)), y = window.scrollY
    // Une longue page : l'écran entier finit par s'assombrir
    m.setVeil(scene?.kind === 'ciel' ? scene.veil ?? .82 : Math.min(1, Math.max(0, y) / VEIL) + Math.min(1, Math.max(0, (y - VEIL) / 320)))
    m.setScroll(Math.max(0, s))
    if (s === scrolled) return false
    scrolled = s
    return true
  }
  const paintSky = () => {
    if (!inks) return
    const quiet = scene?.kind === 'ciel', c = rgb(inks.top).map((v) => v / 255)
    // La nuit, la lune passe derrière le titre ou hors du champ selon l'écran
    m.setSky(skyState(phase, weather, scene?.kind === 'ville' ? [0, 11] : quiet ? [180, 12] : scene ? [6.3, 2.2] : undefined), [c[0], c[1], c[2], 1])
  }
  const same = (a: Scene | undefined, b: Scene) => JSON.stringify(a) === JSON.stringify(b)
  function show(next: Scene) {
    if (dead || same(scene, next)) return
    const last = scene, go = ++asked
    scene = next
    scrolled = -1
    const object = (name: ObjectId, delay?: number) => void m.setObject(name, delay).then(() => { if (go === asked) wake() }, () => {})
    if (next.kind === 'ville') {
      from = last?.kind === 'section' ? last.lot : undefined
      placed = ''
      const open = () => { if (go !== asked || dead) return; m.overCity((l) => next.lots.includes(l), from); wake() }
      if (m.cityReady()) open()
      else { m.overCity(() => false); m.loadCity().then(open, () => {}) }
    } else if (next.kind === 'section') { m.diveTo(next.lot, .575); object(next.object, last?.kind === 'ville' ? .5 : .1) }
    else if (next.kind === 'objet') { m.onWater(.5, true); object(next.object) }
    else m.onWater(next.horizon ?? .06, false)
    paintSky()
    m.setWord(wordOf(word(), Date.now()), font, true)
    scroll()
    wake()
  }

  // ---- la page et le doigt
  addEventListener('scroll', () => { if (scroll()) wake(1200) }, { passive: true, ...on })
  let grip: { x: number; y: number; v: number; t: number } | undefined
  const loose = (e: Event) => scene?.kind !== 'ville' && scene?.kind !== 'ciel' && !document.querySelector('.sheet-bg') && !(e.target as Element | null)?.closest?.('button, a, input, textarea, select, label, summary, [role=button], .content, .tabbar')
  addEventListener('pointerdown', (e) => { if (loose(e)) grip = { x: e.clientX, y: e.clientY, v: 0, t: e.timeStamp } }, on)
  addEventListener('pointermove', (e) => {
    if (!grip) return
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y
    grip = { x: e.clientX, y: e.clientY, v: dx / Math.max(1, e.timeStamp - grip.t) * 1000, t: e.timeStamp }
    m.hold(true)
    m.turn(dx * .011, dy * .004)
    wake()
  }, on)
  const release = () => { m.press(''); m.hold(false); if (grip) { m.fling(grip.v * .011); wake() } else if (scene?.kind === 'ville') wake(1200); grip = undefined }
  addEventListener('pointerup', release, on)
  addEventListener('pointercancel', release, on)
  let late: ReturnType<typeof setTimeout> | undefined
  addEventListener('resize', () => { clearTimeout(late); late = setTimeout(() => { if (dead) return; m.resize(density); placed = ''; scrolled = -1; scroll(); refresh() }, 120) }, on)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(3000) }, on)
  still.addEventListener('change', () => refresh(), on)
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); destroy(); onLost() }, on)
  const second = setInterval(() => {
    if (document.hidden || typeof word() !== 'object') return
    // Un mot neuf arrive sans fondu : l'image est refaite une fois, puis plus rien
    if (m.setWord(wordOf(word(), Date.now()), font)) { if (still.matches) freeze(); else if (!running) image(performance.now()) }
  }, 1000)
  function destroy() { dead = true; abort.abort(); clearInterval(second); clearTimeout(late) }

  m.resize(density)
  // Le très grand mot attend sa police : sinon il s'écrirait dans celle du téléphone
  document.fonts.load(font(100), '0123456789').then(() => { if (dead) return; const w = wordOf(word(), Date.now()); if (w) { m.setWord('', font); m.setWord(w, font, true); wake() } }, () => {})

  const thumbs = new Map<string, Promise<string>>()
  return {
    show, destroy,
    sky(p, w, i) { if (dead || (p === phase && w === weather && inks)) return; phase = p; weather = w; inks = i; paintSky(); wake(3000) },
    press(lot) { if (lot) { m.press(lot); wake(1200) } },
    /** Dessinée une fois par ciel, puis gardée */
    thumbnail(o) {
      const k = `${o} ${phase} ${weather}`
      let p = thumbs.get(k)
      if (!p) { p = m.thumbnail(o).then((c) => c.toDataURL()); p.catch(() => thumbs.delete(k)); thumbs.set(k, p) }
      return p
    },
  }
}
