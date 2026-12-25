// ---------------------------------------------------------------------------
// Le moteur du décor : une seule image WebGL 2, avec le ciel, l'eau, un objet en chrome, un très grand mot, et la ville du Garage.
// Une seule caméra, du haut de la ville jusqu'au ras de l'eau : changer d'écran, c'est lui donner un autre but.
// Il ne décide ni quand dessiner (`Decor.tsx`), ni quoi montrer (`scene.ts`).
// ---------------------------------------------------------------------------
import { CHROME, CHROME_VERT, CITY, CITY_VERT, FALL, FALL_VERT, FULL_VERT, SHADOW, SHADOW_VERT, SKY, WATER, WORD, WORD_VERT } from './shaders'
import { norm, skyState, type SkyState, type Vec3 } from './palette'
import { loadMesh, type ObjectId } from './meshes'
import { LOTS, SHOWS } from './city'

type Ink = [number, number, number, number]
interface Program { pr: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Mesh { pos: WebGLBuffer; nor: WebGLBuffer; idx: WebGLBuffer; count: number; type: number; base: number }
interface Block { vao: WebGLVertexArrayObject; count: number; box: Vec4 }
type Vec4 = [number, number, number, number]
/** Ce qu'on dessine dans la ville : un quartier (une partie du gros maillage) ou un véhicule */
interface Piece { mesh: string; at: Float32Array; tint?: Vec3; first?: number; count?: number; lot?: Vec3 }
interface View { x: number; y: number; z: number; dist: number; pitch: number; tan: number; horizon: number; mirror: number; haze: number }
type Font = (size: number) => string

// ---- calculs
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
function mul(a: Float32Array, b: Float32Array) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return o
}
function lookAlong(o: Vec3, d: Vec3) {
  const r = norm(cross([0, 0, 1], d)), u = cross(d, r)
  return new Float32Array([r[0], u[0], d[0], 0, r[1], u[1], d[1], 0, r[2], u[2], d[2], 0, -dot(r, o), -dot(u, o), -dot(d, o), 1])
}
function place(x: number, y: number, z: number, s = 1, a = 0) {
  const c = Math.cos(a) * s, q = Math.sin(a) * s
  return new Float32Array([c, q, 0, 0, -q, c, 0, 0, 0, 0, s, 0, x, y, z, 1])
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// ---- la ville : échelle, hauteur du quai au-dessus de l'eau, centre du plan ; `TO_WORLD` la tourne à 45° et la pose sur l'eau
const K = .19, QUAY = .30, R2 = Math.SQRT1_2, MID = 24.8
const TO_WORLD = new Float32Array([R2 * K, 0, R2 * K, 0, R2 * K, 0, -R2 * K, 0, 0, K, 0, 0, 0, QUAY * K, -MID * R2 * K, 1])
const LOT_IDS = Object.keys(LOTS), SHADOW_SIZE = 2048
/** Les voitures : axe, ligne, départ, arrivée, vitesse, avance, couleur */
const CARS: ['x' | 'y', number, number, number, number, number, Vec3][] = [
  ['x', -7.5, 2.5, 17.5, .035, .1, [1.1, .3, .25]], ['x', -12.5, 7.5, 22.5, -.03, .3, [.3, .6, 1.2]], ['x', -12.5, 7.5, 22.5, .034, .7, [1.2, .9, .25]], ['x', -17.5, 12.5, 22.5, .05, .55, [1, 1, 1]],
  ['y', 7.5, 0, -12.5, .04, .45, [1, 1, 1]], ['y', 12.5, -2.5, -17.5, .034, .2, [.25, .75, .6]], ['y', 12.5, -2.5, -17.5, -.034, .62, [1.1, .3, .25]], ['y', 17.5, -7.5, -22.5, .03, .8, [1.2, .9, .25]],
]
const F1_TINTS: Vec3[] = [[1, 1, 1], [.35, .55, 1.6], [1.1, .9, .3]]

const LENS = Math.tan(20 * Math.PI / 180), WORD_W = 1024, WORD_H = 512

export type Engine = NonNullable<ReturnType<typeof createEngine>>

/** `null` : ce téléphone ne sait pas faire (l'app reste en couleurs simples) */
export function createEngine(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' })
  if (!ctx) return null
  const gl = ctx

  function program(vs: string, fs: string, named = true): Program {
    const pr = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const o = gl.createShader(type)!
      gl.shaderSource(o, src)
      gl.compileShader(o)
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o) ?? 'shader')
      gl.attachShader(pr, o)
    }
    if (named) { gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n') }
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(pr) ?? 'programme')
    const u: Program['u'] = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) ?? 0
    for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(pr, i)!; u[name] = gl.getUniformLocation(pr, name) }
    return { pr, u }
  }
  const water = program(FULL_VERT, SKY + WATER), chrome = program(CHROME_VERT, SKY + CHROME), wordP = program(WORD_VERT, WORD), fall = program(FALL_VERT, FALL)
  let city: Program | undefined, shadow: Program | undefined

  const buffer = (data: BufferSource, target: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b }
  const quad = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]))
  gl.enableVertexAttribArray(0)
  function drawQuad() {
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.disableVertexAttribArray(1)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  // ---- les objets en chrome (format : en-tête, positions sur 16 bits, normale + ombre douce, triangles)
  const meshes = new Map<ObjectId, Promise<Mesh>>()
  async function readMesh(name: ObjectId): Promise<Mesh> {
    const b = await loadMesh(name), d = new DataView(b)
    const nv = d.getUint32(0, true), count = d.getUint32(4, true), size = d.getUint32(8, true), base = d.getFloat32(12, true)
    let o = 16
    const pos = buffer(new Int16Array(b, o, nv * 3))
    o += nv * 6
    o += (4 - o % 4) % 4
    const packed = new Uint8Array(b, o, nv * 4), normals = new Float32Array(nv * 4), signed = (x: number) => (x > 127 ? x - 256 : x) / 127
    for (let i = 0; i < nv * 4; i++) normals[i] = i % 4 === 3 ? packed[i] / 255 : signed(packed[i])
    const nor = buffer(normals)
    o += nv * 4
    gl.bindVertexArray(null)
    return { pos, nor, idx: buffer(new Uint8Array(b, o, count * size), gl.ELEMENT_ARRAY_BUFFER), count, type: size === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, base }
  }
  /** Un échec (réseau) n'est pas gardé : on réessaiera */
  function mesh(name: ObjectId) {
    let p = meshes.get(name)
    if (!p) { p = readMesh(name); p.catch(() => meshes.delete(name)); meshes.set(name, p) }
    return p
  }
  function drawMesh(m: Mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.pos)
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, m.nor)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx)
    gl.drawElements(gl.TRIANGLES, m.count, m.type, 0)
  }

  // ---- la ville : chargée la première fois qu'on ouvre le Garage
  const blocks: Record<string, Block> = {}
  async function readBlock(name: ObjectId) {
    const b = await loadMesh(name), d = new DataView(b), nv = d.getUint32(0, true), count = d.getUint32(4, true)
    const vao = gl.createVertexArray()
    let o = 24
    gl.bindVertexArray(vao)
    const attribute = (i: number, type: number, bytes: number, normalized: boolean) => {
      buffer(new Uint8Array(b, o, nv * bytes))
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, type, normalized, bytes, 0)
      o += nv * bytes
    }
    attribute(0, gl.UNSIGNED_SHORT, 8, false)
    attribute(1, gl.UNSIGNED_BYTE, 4, true)
    attribute(2, gl.UNSIGNED_BYTE, 4, true)
    buffer(new Uint8Array(b, o, count * 4), gl.ELEMENT_ARRAY_BUFFER)
    gl.bindVertexArray(null)
    blocks[name] = { vao, count, box: [8, 12, 16, 20].map((x) => d.getFloat32(x, true)) as Vec4 }
  }
  const shadowTex = gl.createTexture(), shadowBuf = gl.createFramebuffer()
  let ready = false, building: Promise<void> | undefined
  async function buildCity() {
    await Promise.all((['ville', 'voiture', 'f1', 'mongol'] as const).map(readBlock))
    city = program(CITY_VERT, `#version 300 es\n${SKY}${CITY}`, false)
    shadow = program(SHADOW_VERT, SHADOW, false)
    gl.bindTexture(gl.TEXTURE_2D, shadowTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuf)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    ready = true
  }

  // ---- où en est le décor
  let W = 390, H = 844
  const cam: Vec3 = [0, 1.02, 6.4], org = [0, 0]
  let sky = skyState('jour', 'clair'), skyTo = sky, skyAge = 0
  let object: { name: ObjectId; m: Mesh } | undefined, nextObject: typeof object, wanted: ObjectId | undefined, shown = true, rise = 0, wait = 0
  let yaw = 0, spin = 0, tilt = 0, held = false
  /** Horloge du mouvement (l'eau, les voitures) et horloge des enchaînements */
  let T = 40, clock = 0, last = 0, pace = 1
  let word = '', nextWord: [string, Font] | undefined, wordBox = [2.18, 1.42], wordA = 0, wordTo = 0, ink: Ink = [1, 1, 1, 1], inkTo = ink
  let scroll = 0, veil = 0, veilTo = 0, edge = 1, cityView = false, plain = false, pressed = ''
  /** Quartiers : hauteur (0 sous l'eau, 1 en place), but, départ ; et enfoncement sous le doigt */
  const up: Record<string, number> = {}, upTo: Record<string, number> = {}, upAt: Record<string, number> = {}, push: Record<string, number> = {}
  let cityPV: Float32Array | undefined

  // ---- la caméra : chaque réglage est un ressort sans rebond, on peut donc changer d'avis en route
  const lowView = (horizon = .5): View => ({ x: org[0], y: 1.02, z: org[1], dist: 6.4, pitch: 0, tan: LENS, horizon, mirror: .10, haze: 0 })
  let view = lowView(), goal = lowView()
  const speed: Partial<Record<keyof View, number>> = {}, KEYS = Object.keys(view) as (keyof View)[], STIFF = 4.6
  function moveCamera(dt: number) {
    const e = Math.exp(-STIFF * dt)
    for (const k of KEYS) {
      const d = view[k] - goal[k], v = speed[k] ?? 0, x = (v + STIFF * d) * dt
      speed[k] = (v - STIFF * x) * e
      view[k] = goal[k] + (d + x) * e
    }
  }
  /** La page défile : l'horizon monte avec elle, au pixel près */
  function projection(aspect: number, v: Pick<View, 'dist' | 'pitch' | 'tan' | 'horizon'> = view, shift = scroll / H) {
    const n = .016 * v.dist, f = 10 * v.dist, P = new Float32Array(16), c = Math.cos(v.pitch), s = Math.sin(v.pitch)
    P[0] = 1 / (v.tan * aspect); P[5] = 1 / v.tan; P[9] = 1 - 2 * (v.horizon + shift); P[10] = -(f + n) / (f - n); P[11] = -1; P[14] = -2 * f * n / (f - n)
    return mul(P, new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, -cam[0], -(c * cam[1] - s * cam[2]), -(s * cam[1] + c * cam[2]), 1]))
  }

  // ---- les quartiers : chacun sort de l'eau ou s'y enfonce à son tour, de proche en proche
  const lotAt = (n?: string): [number, number] => { const l = n ? LOTS[n] : undefined; return l ? [(l[0] + l[1]) * R2 * K, (l[0] - l[1] - MID) * R2 * K] : [0, 1] }
  function setLots(visible: (n: string) => boolean, from?: string, diving?: string) {
    const [fx, fz] = lotAt(from)
    for (const n of LOT_IDS) {
      const to = visible(n) ? 1 : 0
      if (upTo[n] === to) continue
      const [x, z] = lotAt(n), d = Math.hypot(x - fx, z - fz)
      upTo[n] = to
      upAt[n] = clock + (to ? .12 + Math.min(.7, d * .16) : n === diving ? .42 : Math.min(.2, d * .05))
    }
  }
  function pieces(): Piece[] {
    const list: Piece[] = []
    for (const n of LOT_IDS) {
      const u = up[n] ?? 0, l = LOTS[n]
      if (u < .004) continue
      const z = -((1 - u) ** 3) * 7.2 - (push[n] ?? 0) * .26
      list.push({ mesh: 'ville', at: place(0, 0, z), first: l[2], count: l[3] - l[2], lot: [0, 0, z] })
    }
    // Les voitures roulent d'un quartier à l'autre : seulement dans une ville entière
    if (LOT_IDS.some((n) => (up[n] ?? 0) < .999)) return list
    for (const [axis, line, a, b, v, o, tint] of CARS) {
      const s = (T * v + o) % 1, q = a + (b - a) * ((s + 1) % 1), d = Math.sign(v) * Math.sign(b - a)
      list.push({ mesh: 'voiture', tint, at: axis === 'x' ? place(q, line - .18 * d, 0, 1.15, d > 0 ? 0 : Math.PI) : place(line + .18 * d, q, 0, 1.15, d > 0 ? Math.PI / 2 : -Math.PI / 2) })
    }
    const [mx, my] = LOTS.moto
    const track = (t: number) => { const a = t * 2 * Math.PI, c = Math.cos(a); return [mx + .62 * clamp(c * 1.8, -1, 1) + .816 * c, my - .18 + Math.sin(a)] }
    F1_TINTS.forEach((tint, i) => { const t = -(T * .16 + i * .06) % 1, p = track(t), q = track(t - .01); list.push({ mesh: 'f1', tint, at: place(p[0], p[1], .1, .8, Math.atan2(q[1] - p[1], q[0] - p[0])) }) })
    if (!sky.rain && !sky.snow) list.push({ mesh: 'mongol', at: place(7.6 + Math.sin(T * .05) * .5, 1.6, 4 + Math.sin(T * .4) * .2, 1.5) })
    return list
  }
  function drawPieces(p: Program, list: Piece[]) {
    for (const { mesh: name, at, tint, first = 0, count, lot } of list) {
      const b = blocks[name]
      gl.uniformMatrix4fv(p.u.W, false, at)
      gl.uniform4fv(p.u.box, b.box)
      if (p.u.dl) { gl.uniform3fv(p.u.dl, lot ?? [0, 0, 0]); gl.uniform3fv(p.u.gain, (tint ?? [1, 1, 1]).map((v) => v * sky.gain)) }
      gl.bindVertexArray(b.vao)
      gl.drawElements(gl.TRIANGLES, count ?? b.count, gl.UNSIGNED_INT, first * 4)
    }
    gl.bindVertexArray(null)
  }
  let shadowMatrix = new Float32Array(16)
  function drawShadows(list: Piece[]) {
    const r = 21, d = sky.vSun, c: Vec3 = [12.4 + d[0] * 40, -12.4 + d[1] * 40, d[2] * 40]
    shadowMatrix = mul(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 78, 0, 0, 0, -1.03, 1]), lookAlong(c, d))
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuf)
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(shadow!.pr)
    gl.uniformMatrix4fv(shadow!.u.PV, false, shadowMatrix)
    drawPieces(shadow!, list)
  }
  /** `mir` : 1 pour l'objet, -1 pour son reflet */
  function drawCity(mir: 1 | -1, PV: Float32Array, list: Piece[]) {
    if (!list.length) return
    const p = city!, s = cam[0] / (R2 * K), d = cam[2] / (R2 * K) + MID
    engage(p)
    gl.uniformMatrix4fv(p.u.PV, false, mul(PV, TO_WORLD))
    gl.uniformMatrix4fv(p.u.SM, false, shadowMatrix)
    for (const k of ['vSun', 'vSunC', 'amb', 'sol'] as const) gl.uniform3fv(p.u[k], sky[k])
    gl.uniform3f(p.u.cam, (s + d) / 2, (s - d) / 2, cam[1] / K - QUAY)
    gl.uniform1f(p.u.vNuit, sky.vNuit)
    gl.uniform1f(p.u.px, 1 / SHADOW_SIZE)
    gl.uniform1f(p.u.mir, mir)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, shadowTex)
    gl.uniform1i(p.u.sh, 2)
    drawPieces(p, list)
    gl.activeTexture(gl.TEXTURE0)
  }

  // ---- l'objet et le mot
  function engage(p: Program) {
    gl.useProgram(p.pr)
    for (const k of ['cH', 'cM', 'cZ', 'sunD', 'sunC', 'cloudL', 'cloudD', 'deep'] as const) if (p.u[k]) gl.uniform3fv(p.u[k], sky[k])
    for (const k of ['cover', 'stars', 'moon', 'snow', 'rain', 'nuit'] as const) if (p.u[k]) gl.uniform1f(p.u[k], sky[k])
    if (p.u.T) gl.uniform1f(p.u.T, T)
    if (p.u.cam) gl.uniform3fv(p.u.cam, cam)
  }
  function posture(o: NonNullable<typeof object>, turn: number, k: number, pitch = tilt) {
    const f = SHOWS[o.name], s = (f?.s ?? 1) * (.92 + .08 * k), a = (f?.a ?? 0) + turn, c = Math.cos(a), q = Math.sin(a), pi = (f?.p ?? 0) + pitch, cp = Math.cos(pi), sp = Math.sin(pi)
    const y = -o.m.base * s + (f?.y ?? .02)
    return new Float32Array([c * s, 0, -q * s, 0, -q * cp * s, -sp * s, -c * cp * s, 0, -q * sp * s, cp * s, -c * sp * s, 0, 0, y, 0, 1])
  }
  function drawObject(mir: 1 | -1, PV: Float32Array) {
    if (!object || rise < .002) return
    engage(chrome)
    const M = posture(object, yaw, rise)
    M[12] += org[0]
    M[14] += org[1]
    M[13] += Math.sin(T * .9) * .012 - (1 - rise) ** 2 * 2.4
    gl.uniformMatrix4fv(chrome.u.PV, false, PV)
    gl.uniformMatrix4fv(chrome.u.W, false, M)
    gl.uniform1f(chrome.u.mir, mir)
    gl.uniform1f(chrome.u.tint, 0)
    gl.uniform3f(chrome.u.body, 1, 1, 1)
    drawMesh(object.m)
  }
  const wordTex = gl.createTexture(), paper = document.createElement('canvas'), pen = paper.getContext('2d')!
  paper.width = WORD_W
  paper.height = WORD_H
  const smooth = (t: WebGLTexture) => { gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v) }
  function writeWord() {
    const [s, font] = nextWord!
    nextWord = undefined
    wordBox = plain ? [2.1, 1.28] : [2.18, 1.42]
    if (s === word) return
    word = s
    pen.clearRect(0, 0, WORD_W, WORD_H)
    pen.fillStyle = '#fff'
    pen.textAlign = 'center'
    pen.textBaseline = 'alphabetic'
    let z = 440
    pen.font = font(z)
    const w = pen.measureText(s).width
    if (w > WORD_W - 126) { z *= (WORD_W - 126) / w; pen.font = font(z) }
    pen.fillText(s, WORD_W / 2, WORD_H / 2 + z * .35)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
    smooth(wordTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0)
  }
  function drawWord(mir: 1 | -1, PV: Float32Array) {
    const a = ink[3] * wordA * Math.max(0, 1 - veil) * (mir < 0 && (cityView || plain) ? 0 : 1)
    if (!word || a < .01) return
    gl.useProgram(wordP.pr)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.depthMask(false)
    gl.uniformMatrix4fv(wordP.u.PV, false, PV)
    gl.uniform4f(wordP.u.box, org[0], wordBox[0], wordBox[1], wordBox[1] / 2)
    gl.uniform1f(wordP.u.z, org[1] - 1.6)
    gl.uniform1f(wordP.u.mir, mir)
    gl.uniform4f(wordP.u.ink, ink[0], ink[1], ink[2], a)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, wordTex)
    gl.uniform1i(wordP.u.t, 1)
    drawQuad()
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE0)
  }

  // ---- un pas de temps, puis une image
  function step(t: number) {
    const dt = Math.min(.05, (t - last) / 1000 || .016), k = 1 - Math.exp(-dt * 2.6)
    last = t
    clock += dt
    T = (T + dt * pace) % 1200
    if (sky !== skyTo) {
      skyAge += dt
      if (skyAge > 2.6) sky = skyTo
      else {
        const from = sky as unknown as Record<string, number | Vec3>, to = skyTo as unknown as typeof from
        sky = Object.fromEntries(Object.entries(to).map(([n, v]) => { const f = from[n]; return [n, Array.isArray(v) ? v.map((x, i) => (f as Vec3)[i] + (x - (f as Vec3)[i]) * k) : (f as number) + (v - (f as number)) * k] })) as unknown as SkyState
      }
    }
    ink = ink.map((v, i) => v + (inkTo[i] - v) * k) as Ink
    wordA += ((nextWord ? 0 : wordTo) - wordA) * k * (nextWord || !wordTo ? 3.4 : 1.4)
    if (nextWord && wordA < .04) writeWord()
    veil += (veilTo - veil) * Math.min(1, k * 3)
    edge += ((shown ? 1 : 0) - edge) * k * 1.4
    moveCamera(dt)
    for (const n of LOT_IDS) {
      if (clock > (upAt[n] ?? 0)) up[n] = clamp((up[n] ?? 0) + (upTo[n] ? dt / .75 : -dt / .5), 0, 1)
      const to = n === pressed ? 1 : 0
      if (to || push[n]) { push[n] = (push[n] ?? 0) + (to - (push[n] ?? 0)) * Math.min(1, dt * 18); if (!to && push[n] < .004) push[n] = 0 }
    }
    if (!shown) rise = Math.max(0, rise - dt * 2.6)
    else if (nextObject) { rise -= dt * 3.2; if (rise <= 0) { object = nextObject; nextObject = undefined; rise = 0; yaw = -.9; spin = 0 } }
    else if (rise < 1 && clock > wait) rise = Math.min(1, rise + dt * 1.5)
    if (!held) {
      spin *= Math.exp(-dt * 1.7)
      yaw += spin * dt
      yaw += (Math.sin(T * .33) * .16 - yaw) * (1 - Math.exp(-dt * (Math.abs(spin) > .3 ? .1 : 1.5)))
      tilt -= tilt * k
    }
  }
  const mirrorBuf = gl.createFramebuffer(), mirrorTex = gl.createTexture(), mirrorDepth = gl.createRenderbuffer()
  let mw = 2, mh = 2
  function render(w: number, h: number) {
    const aspect = w / h
    cam[0] = view.x
    cam[1] = view.y + view.dist * Math.sin(view.pitch)
    cam[2] = view.z + view.dist * Math.cos(view.pitch)
    const PV = projection(aspect), list = ready ? pieces() : []
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    if (list.length) drawShadows(list)
    // Le reflet d'abord, que l'eau ira lire
    gl.bindFramebuffer(gl.FRAMEBUFFER, mirrorBuf)
    gl.viewport(0, 0, mw, mh)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (sky.snow < .95) { drawWord(-1, PV); drawObject(-1, PV); drawCity(-1, PV, list) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    engage(water)
    const u = water.u, f = (n: string, v: number) => gl.uniform1f(u[n], v)
    gl.uniform2f(u.R, w, h)
    f('tan2', view.tan)
    f('asp', aspect)
    f('shift', (1 - 2 * (view.horizon + scroll / H)) * view.tan)
    f('voile', veil)
    f('bord', edge)
    f('moon', sky.moon * edge)
    f('pitchC', Math.cos(view.pitch))
    f('pitchS', Math.sin(view.pitch))
    f('tz', 6.4 / view.dist)
    f('miroir', view.mirror)
    f('haze', view.haze)
    gl.uniform2f(u.org, org[0], org[1])
    f('objR', object && rise > .002 ? (SHOWS[object.name]?.r ?? .85) * rise : .01)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, mirrorTex)
    gl.uniform1i(u.ref, 0)
    gl.depthMask(false)
    drawQuad()
    gl.depthMask(true)
    drawWord(1, PV)
    drawObject(1, PV)
    drawCity(1, PV, list)
    if (sky.rain > .01 || sky.snow > .01) {
      gl.useProgram(fall.pr)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1f(fall.u.rain, sky.rain)
      gl.uniform1f(fall.u.snow, sky.snow)
      gl.uniform1f(fall.u.T, T)
      gl.uniform1f(fall.u.asp, aspect)
      gl.uniform3fv(fall.u.col, sky.cM.map((v) => Math.min(1, v ** .4545 * .4 + .62)))
      drawQuad()
      gl.disable(gl.BLEND)
    }
  }

  // ---- vignette : l'objet seul, fond transparent, avec le ciel du moment dans ses reflets
  const thumbTex = gl.createTexture(), thumbBuf = gl.createFramebuffer(), thumbDepth = gl.createRenderbuffer(), THUMB = 384
  let thumbReady = false
  async function thumbnail(name: ObjectId): Promise<HTMLCanvasElement> {
    const m = await mesh(name)
    const keep = { sky, cam: [...cam] }
    if (!thumbReady) {
      thumbReady = true
      smooth(thumbTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, THUMB, THUMB, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindRenderbuffer(gl.RENDERBUFFER, thumbDepth)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, THUMB, THUMB)
      gl.bindFramebuffer(gl.FRAMEBUFFER, thumbBuf)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, thumbTex, 0)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, thumbDepth)
    }
    sky = skyTo
    cam[0] = 0; cam[1] = 3.1; cam[2] = 9
    gl.bindFramebuffer(gl.FRAMEBUFFER, thumbBuf)
    gl.viewport(0, 0, THUMB, THUMB)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    const f = SHOWS[name], k = (f?.v ?? 1) / (f?.s ?? 1), M = posture({ name, m }, 0, 1, 0)
    for (let i = 0; i < 12; i++) M[i] *= k
    M[13] = 3
    engage(chrome)
    gl.uniformMatrix4fv(chrome.u.PV, false, projection(1, { dist: 6.4, pitch: 0, tan: Math.tan(6.5 * Math.PI / 180), horizon: .5 }, 0))
    gl.uniformMatrix4fv(chrome.u.W, false, M)
    gl.uniform1f(chrome.u.mir, 1)
    gl.uniform1f(chrome.u.tint, 0)
    gl.uniform3f(chrome.u.body, 1, 1, 1)
    drawMesh(m)
    const px = new Uint8Array(THUMB * THUMB * 4)
    gl.readPixels(0, 0, THUMB, THUMB, gl.RGBA, gl.UNSIGNED_BYTE, px)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    sky = keep.sky
    cam[0] = keep.cam[0]; cam[1] = keep.cam[1]; cam[2] = keep.cam[2]
    // Retournée (WebGL compte depuis le bas) et réduite de moitié, ce qui lisse les bords
    const full = document.createElement('canvas'), half = document.createElement('canvas')
    full.width = full.height = THUMB
    half.width = half.height = THUMB / 2
    const g = full.getContext('2d')!, img = g.createImageData(THUMB, THUMB), row = THUMB * 4
    for (let y = 0; y < THUMB; y++) img.data.set(px.subarray((THUMB - 1 - y) * row, (THUMB - y) * row), y * row)
    g.putImageData(img, 0, 0)
    half.getContext('2d')!.drawImage(full, 0, 0, THUMB / 2, THUMB / 2)
    return half
  }

  return {
    mesh, thumbnail,
    /** Charge et prépare la ville (une fois) ; en échec, l'appel suivant réessaie */
    loadCity: () => (building ??= buildCity().catch((e) => { building = undefined; throw e })),
    cityReady: () => ready,
    setSky(state: SkyState, color: Ink) { skyTo = state; skyAge = 0; inkTo = color },
    /** Montre un objet : le précédent s'enfonce d'abord. `delay` : secondes avant de sortir de l'eau */
    async setObject(name: ObjectId, delay = 0) {
      wanted = name
      const m = await mesh(name)
      if (wanted !== name || (object?.name === name && !nextObject)) return
      if (object?.name === name) { nextObject = undefined; return }
      if (object && rise > .002) { nextObject = { name, m }; return }
      object = { name, m }
      nextObject = undefined
      rise = 0
      yaw = -.9
      wait = clock + delay
    },
    /** Le très grand mot derrière l'objet ('' : aucun). `soft` : l'ancien s'efface avant. Vrai si l'image doit être refaite */
    setWord(s: string, font: Font, soft = false): boolean {
      if (s === (nextWord ? nextWord[0] : word) && !soft) { const same = wordTo === (s ? 1 : 0); wordTo = s ? 1 : 0; return !same }
      if (!s) { const was = wordTo; nextWord = undefined; wordTo = 0; return was > 0 }
      nextWord = [s, font]
      wordTo = 1
      if (!soft || wordA < .04) writeWord()
      return true
    },
    setVeil(v: number) { veilTo = v },
    setScroll(y: number) { scroll = y },
    setPace(v: number) { pace = v },
    pace: () => pace,
    // ---- les trois places de la caméra
    /** Au-dessus de la ville ; `from` : le quartier d'où l'on revient, `visible` : ceux qui sortent de l'eau */
    overCity(visible: (lot: string) => boolean, from?: string) {
      cityView = true
      shown = false
      setLots(visible, from)
      const a = W / H
      goal = { x: 0, y: 0, z: 0, dist: K * Math.max(27.5 / .281 * 1.06, 14.9 / (.281 * a)), pitch: .60, tan: Math.tan(8 * Math.PI / 180), horizon: .5, mirror: .30, haze: .85 }
    },
    /** Au ras de l'eau, là où se trouvait le quartier `lot` */
    diveTo(lot: string, horizon: number) {
      cityView = false
      plain = true
      if (upTo[lot]) { const [x, z] = lotAt(lot); org[0] = x; org[1] = z }
      setLots(() => false, lot, lot)
      shown = true
      goal = lowView(horizon)
    },
    /** Au ras de l'eau, avec ou sans objet */
    onWater(horizon: number, withObject: boolean) {
      cityView = plain = false
      setLots(() => false)
      shown = withObject
      goal = lowView(horizon)
    },
    press(lot: string) { pressed = lot },
    // ---- le doigt sur l'objet
    hold(v: boolean) { held = v },
    turn(dx: number, dy: number) { yaw += dx; tilt = clamp(tilt + dy, -.5, .5) },
    fling(v: number) { spin = v },
    /** Un point de la ville → sa place à l'écran, page en haut, caméra arrivée */
    project([x, y]: readonly [number, number]): [number, number] {
      if (!cityPV) return [0, 0]
      const m = cityPV, o = [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[12 + r])
      return [(o[0] / o[3] * .5 + .5) * W, (.5 - o[1] / o[3] * .5) * H]
    },
    /** Tout saute à sa place (« Réduire les animations ») */
    jump() {
      sky = skyTo
      if (nextWord) writeWord()
      ink = inkTo
      wordA = wordTo
      veil = veilTo
      rise = shown ? 1 : 0
      edge = shown ? 1 : 0
      if (nextObject) { object = nextObject; nextObject = undefined }
      yaw = 0
      view = { ...goal }
      for (const k of KEYS) speed[k] = 0
      for (const n of LOT_IDS) up[n] = upTo[n] ?? 0
    },
    /** À la taille de l'écran ; `density` : pixels par point, au plus */
    resize(density: number) {
      const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, density)
      W = r.width || 390
      H = r.height || 844
      canvas.width = W * d
      canvas.height = H * d
      mw = Math.round(canvas.width / 2)
      mh = Math.round(canvas.height / 2)
      smooth(mirrorTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindRenderbuffer(gl.RENDERBUFFER, mirrorDepth)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, mw, mh)
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirrorBuf)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirrorTex, 0)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirrorDepth)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    },
    /** Tout est en place : on peut arrêter de dessiner */
    settled: () => sky === skyTo && !nextObject && !nextWord && Math.abs(rise - (shown && object ? 1 : 0)) < .01 && Math.abs(wordA - wordTo) < .02 && Math.abs(veil - veilTo) < .01
      && ink.every((v, i) => Math.abs(v - inkTo[i]) < .01) && LOT_IDS.every((n) => (up[n] ?? 0) === (upTo[n] ?? 0) && !(push[n] > 0)) && KEYS.every((k) => Math.abs(view[k] - goal[k]) < .003 * Math.max(1, Math.abs(goal[k]))),
    frame(t: number) {
      step(t)
      render(canvas.width, canvas.height)
      if (cityView) { cam[0] = goal.x; cam[1] = goal.y + goal.dist * Math.sin(goal.pitch); cam[2] = goal.z + goal.dist * Math.cos(goal.pitch); cityPV = mul(projection(W / H, goal, 0), TO_WORLD) }
    },
  }
}
