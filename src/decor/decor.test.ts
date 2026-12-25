import { describe, expect, it } from 'vitest'
import { buildAgenda } from '../agenda'
import { emptyData } from '../data'
import { SECTIONS } from '../sections'
import type { Phase } from '../sky'
import type { SectionId } from '../types'
import { LOTS, SHOWS } from './city'
import { heroOf, type HeroState } from './hero'
import { meshUrl, type ObjectId } from './meshes'
import { inksOf, type Weather } from './palette'
import { cityLots, lotOf, objectOf, wordOf } from './scene'

const ids = SECTIONS.map((s) => s.id)
const now = new Date('2026-12-24T14:20:00')
const state: HeroState = { data: emptyData(), sports: [], agenda: buildAgenda({}), now }

describe('scènes du décor', () => {
  it('une section a son quartier dans la ville et son objet en chrome', () => {
    for (const id of ids) {
      expect(LOTS[lotOf(id)], id).toBeDefined()
      expect(meshUrl(heroOf(id, state).object), id).toBeDefined()
    }
    expect(Object.keys(SHOWS).length).toBeGreaterThan(0)
  })
  it('un quartier par section affichée ; le chantier seulement quand rien n’est masqué', () => {
    expect(cityLots(ids)).toContain('chantier')
    expect(cityLots(ids.slice(1))).not.toContain('chantier')
    expect(cityLots(ids.slice(1))).toHaveLength(ids.length - 1)
  })
  it('un compte à rebours passe aux secondes dans la dernière heure', () => {
    const t = now.getTime()
    expect(wordOf({ until: t + 47 * 60_000 + 12_000 }, t)).toBe('47:12')
    expect(wordOf({ until: t + 3_600_000 * 2 + 600_000 }, t)).toBe('2h10')
    expect(wordOf({ until: t - 5000 }, t)).toBe('0:00')
    expect(wordOf('J-3', t)).toBe('J-3')
    expect(wordOf(undefined, t)).toBe('')
  })
  it('l’objet d’un rendez-vous perso suit son titre, sinon celui de Perso', () => {
    const of = (title: string, section: SectionId = 'sorties') => objectOf({ section, title, kind: 'perso' })
    expect(of('Dîner chez Léa')).toBe('lieux')
    expect(of('Ciné maybe')).toBe('medias')
    expect(of('Foot avec Sam')).toBe('foot')
    expect(of('Coiffeur')).toBe('perso')
    expect(of('Dîner d’équipe', 'travail')).toBe('travail')
    // Un mot dans un autre mot ne compte pas
    expect(of('Barbecue')).toBe('perso')
  })
  it('sans rien de noté, une section montre son objet et jamais un zéro inventé', () => {
    for (const id of ids) { const h = heroOf(id, state); expect(h.title, id).toBeTruthy(); expect(h.word, id).not.toBe('0') }
  })
})

// Contraste des couleurs de texte posées sur le bord de l'eau (les pixels du décor se mesurent à l'écran)
const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }
describe('encres', () => {
  const skies = (['aube', 'jour', 'soir', 'nuit'] as Phase[]).flatMap((p) => (['clair', 'gris', 'pluie', 'neige'] as Weather[]).map((w) => [p, w] as const))
  it.each(skies)('%s, %s : onglets et feuilles lisibles, noms des quartiers détachés de leur contour', (p, w) => {
    const i = inksOf(p, w)
    expect(contrast(i.low, i.edge)).toBeGreaterThan(9)
    expect(contrast(i.name, i.halo)).toBeGreaterThan(9)
  })
  it('chaque objet nommé dans le code a son fichier', () => {
    for (const o of ['goutte', 'fl_mfk', 'fl_lv', 'fl_rect', 'fl_dome', 'fl_oval', 'fl_tube', 'ville', 'voiture', 'f1', 'mongol'] as ObjectId[]) expect(meshUrl(o), o).toBeDefined()
  })
})
