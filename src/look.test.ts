import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, mix } from './color'
import { LIVERIES, LIVERY_KEYS, liveryOf, liveryVars } from './livery'
import { airOf, GLASS, lookOf, momentOf, moonPhase, SKIES, sunTimes, type Air, type Phase } from './sky'

const hm = (d?: Date) => d?.toISOString().slice(11, 16)
const near = (d: Date | undefined, h: string) => Math.abs(d!.getTime() - new Date(`${d!.toISOString().slice(0, 10)}T${h}:00Z`).getTime()) <= 5 * 60e3

describe('le ciel', () => {
  it('lever et coucher du soleil : hiver, été, ailleurs, pôle', () => {
    const w = sunTimes('2026-12-21'), s = sunTimes('2026-06-21'), r = sunTimes('2026-12-21', { lat: -21.1, lon: 55.5 })
    expect([near(w?.rise, '07:41'), near(w?.set, '15:56'), near(s?.rise, '03:47'), near(s?.set, '19:58'), near(r?.rise, '01:36')], [w?.rise, w?.set, s?.rise, s?.set, r?.rise].map(hm).join()).toEqual(Array(5).fill(true))
    expect(sunTimes('2026-12-21', { lat: 80, lon: 0 })).toBeUndefined()
  })
  it('moments du jour', () => {
    const at = (h: string, day = '2026-12-21') => momentOf(new Date(`${day}T${h}:00${day.slice(5, 7) === '06' ? '+02:00' : '+01:00'}`)).phase
    expect(['03:00', '08:20', '09:30', '13:00', '16:30', '17:20', '19:00'].map((h) => at(h))).toEqual(['nuit', 'aube', 'aube', 'jour', 'soir', 'soir', 'nuit'])
    expect(['05:30', '13:00', '21:30', '23:00'].map((h) => at(h, '2026-06-21'))).toEqual(['aube', 'jour', 'soir', 'nuit'])
  })
  it('l’astre avance d’un bord à l’autre, minuit compris', () => {
    const way = (d: string) => momentOf(new Date(`${d}:00+01:00`)).way
    const l = ['2026-12-21T19:00', '2026-12-21T23:30', '2026-12-22T00:30', '2026-12-22T06:00'].map(way)
    expect([...l].sort((a, b) => a - b)).toEqual(l)
    expect(l[0] > 0 && l[3] < 1 && way('2026-12-21T12:50') > 0.45 && way('2026-12-21T12:50') < 0.55).toBe(true)
  })
  it('code météo → ciel ; sans météo, dégagé', () => { expect([undefined, 0, 3, 45, 61, 73, 81, 86, 95].map(airOf)).toEqual(['clair', 'clair', 'gris', 'gris', 'pluie', 'neige', 'pluie', 'neige', 'orage']) })
  it('le texte se lit sur tous les ciels, en clair et en sombre, même un peu transparent', () => {
    const bad = (Object.keys(SKIES) as Phase[]).flatMap((p) => (Object.keys(SKIES[p]) as Air[]).flatMap((a) => [false, true].flatMap((dark) => {
      const { stops, ink } = lookOf(p, a, dark)
      return [0, 0.5, 1].map((t) => mix(stops[0], stops[1], t)).filter((bg) => contrast(mix(bg, ink, 0.88), bg) < 4.5).map((bg) => `${p} ${a} ${dark} ${bg} ${contrast(mix(bg, ink, 0.88), bg).toFixed(2)}`)
    })))
    expect(bad).toEqual([])
  })
  it('les bulles (météo, radio) se lisent sur tout le ciel, nuages compris', () => {
    const bad = (Object.keys(SKIES) as Phase[]).flatMap((p) => (Object.keys(SKIES[p]) as Air[]).flatMap((a) => [false, true].flatMap((dark) => {
      const { stops, ink } = lookOf(p, a, dark), [g, part] = ink === '#ffffff' ? GLASS.dark : GLASS.light
      return stops.flatMap((s) => [s, mix(s, '#ffffff', 0.1)]).map((s) => contrast(mix(s, g, part), ink)).filter((c) => c < 4.5).map((c) => `${p} ${a} ${dark} ${c.toFixed(2)}`)
    })))
    expect(bad).toEqual([])
  })
  it('lune : pleine le 23 décembre 2026, nouvelle le 9', () => {
    expect(Math.abs(moonPhase(new Date('2026-12-24T01:28Z')) - 0.5)).toBeLessThan(0.03)
    const n = moonPhase(new Date('2026-12-09T00:52Z')); expect(Math.min(n, 1 - n)).toBeLessThan(0.03)
  })
})

describe('couleurs', () => {
  it('chaque texte se lit sur chaque fond où il se pose, en clair et en sombre', () => {
    const css = readFileSync('src/index.css', 'utf8'), blocks = [...css.matchAll(/:root \{([\s\S]*?)\n\s*\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/--([a-z-]+): (#[0-9a-f]{3,6});/g)].map(([, k, v]) => [k, v.length === 4 ? `#${[...v.slice(1)].map((x) => x + x).join('')}` : v])))
    const light = blocks[0], dark = { ...light, ...blocks[1] }
    const pages = ['bg', 'card', 'well'], pairs = [...['fg', 'muted', 'accent', 'pos', 'neg', 'warn'].flatMap((t) => pages.map((b) => [t, b])), ['ok', 'ok-bg'], ['warn', 'warn-bg'], ['no', 'no-bg']]
    const bad = [light, dark].flatMap((c, i) => pairs.filter(([t, b]) => contrast(c[t], c[b]) < 4.5).map(([t, b]) => `${i ? 'sombre' : 'clair'} ${t} sur ${b} : ${contrast(c[t], c[b]).toFixed(2)}`))
    expect([Object.keys(light).length > 20, bad]).toEqual([true, []])
    expect([contrast(light.night, '#ffffff'), contrast(dark.night, '#ffffff'), contrast(light.brand, '#ffffff')].map((x) => x >= 4.5)).toEqual([true, true, true])
  })
  it('chaque livrée se lit, en clair et en sombre', () => {
    const bad = LIVERIES.filter((l) => l.id !== 'paddock').flatMap((l) => {
      const v = liveryVars(l)
      return [
        ['panneau', contrast(l.night, '#ffffff'), 7], ['bouton clair', contrast(v['--main-l'], v['--main-ink-l']), 4.5], ['bouton sombre', contrast(v['--main-d'], v['--main-ink-d']), 4.5],
        ['accent clair', contrast(v['--brand-ink-l'], '#f3f4f7'), 4.5], ['accent sombre', contrast(v['--brand-ink-d'], '#1f232d'), 4.5], ['blanc sur accent', contrast(l.brand, '#ffffff'), 4.4],
      ].filter(([, c, min]) => c < min).map(([n, c]) => `${l.id} ${n} ${(c as number).toFixed(2)}`)
    })
    expect(bad).toEqual([])
  })
  it('livrée inconnue : celle d’origine, sans rien poser ; aucune variable oubliée au retour', () => {
    expect([liveryOf('nope').id, liveryOf().id, liveryVars(liveryOf())]).toEqual(['paddock', 'paddock', {}])
    expect(Object.keys(liveryVars(LIVERIES[1])).sort()).toEqual([...LIVERY_KEYS].sort())
  })
})
