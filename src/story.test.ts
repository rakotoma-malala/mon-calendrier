import { describe, expect, it } from 'vitest'
import { colorsOf, formOf, piece } from './art/garderobe'
import { flacon, juice } from './art/flacon'
import { enseigne } from './art/enseignes'
import { signOf, signs, specialDays, tripOn } from './monthMarks'
import { SECTIONS } from './sections'
import { STORY, STORY_MAX, storyItems, storyShown } from './story'
import { normalizeData } from './data'
import { tints } from './wardrobe'
import type { Perfume, SportEvent, Trip, Wear, WearKind } from './types'

const day = '2026-12-24'
const perfume = (x: Partial<Perfume> = {}): Perfume => ({ id: 'p', name: 'Imagination', brand: 'Louis Vuitton', list: 'collection', notes: { top: 'cédrat', heart: 'néroli', base: 'ambrox' }, seasons: [], moments: [], addedAt: day, ...x })
const wear = (name: string, kind: WearKind = 'sneakers', color?: string): Wear => ({ id: name, name, kind, color, addedAt: day })
const match = (x: Partial<SportEvent>): SportEvent => ({ id: 'm', section: 'foot', title: 'PSG – Marseille', start: `${day}T20:00`, competition: 'Ligue 1', ...x })
const full = normalizeData({
  version: 1, perfumes: [perfume()], perfumeLog: { [day]: 'p' }, wears: [wear('Samba')], wearLog: { [day]: 'Samba' }, diary: { [day]: ' Trop de fromage ' },
  medias: [{ id: 's', title: 'Severance', kind: 'serie', status: 'en-cours', progress: 'S2E3' }],
  events: [{ id: 'e', section: 'sorties', title: 'RDV secret', start: `${day}T10:00` }], tasks: [{ id: 't', date: day, text: 'Dossier secret', done: false }],
  transactions: [{ id: 'x', kind: 'depense', label: 'Achat secret', amount: 12, date: day, category: 'Autre' }], city: { name: 'Ville secrète', lat: 1, lon: 1 },
}, day)

describe('story du jour', () => {
  it('tout ce qui est noté, dans l’ordre de l’image, et quatre sujets au plus', () => {
    const l = storyItems(full, [match({})], day)
    expect(l.map((x) => x.k)).toEqual(Object.keys(STORY))
    expect(storyShown(l, []).map((x) => x.k)).toEqual(['parfum', 'tenue', 'match', 'mot'])
    expect(storyShown(l, ['mot', 'parfum']).map((x) => x.k)).toEqual(['tenue', 'match', 'serie'])
    expect(storyShown([...l, ...l], []).length).toBe(STORY_MAX)
  })
  it('jamais le budget, le travail, un rendez-vous ni la ville', () => { expect(JSON.stringify(storyItems(full, [match({})], day))).not.toMatch(/secr[eè]t/i) })
  it('rien de noté : rien à montrer ; un autre jour non plus', () => { expect([storyItems(normalizeData({ version: 1 }), [], day), storyItems(full, [match({})], '2026-12-26').map((x) => x.k)]).toEqual([[], ['serie']]) })
  it('le PSG passe devant, puis la course ; un résultat caché le reste', () => {
    const gp = match({ id: 'g', section: 'moto', title: 'GP de Monaco', start: `${day}T15:00` }), kc = match({ id: 'k', section: 'esport', title: 'KC – GM', start: `${day}T12:00` })
    const of = (l: SportEvent[]) => storyItems(full, l, day).find((x) => x.k === 'match')
    expect(of([kc, gp, match({ result: '3–1' })])).toMatchObject({ kind: 'psg', result: '3–1' })
    expect([of([kc, gp]), of([kc])]).toMatchObject([{ kind: 'gp' }, { kind: 'autre', when: '12:00' }])
    expect(of([match({ result: '3–1', veiled: true })])).not.toHaveProperty('result')
    expect(of([match({ section: 'medias', title: 'Dune 3' })])).toBeUndefined()
  })
  it('les choix sont gardés avec les données ; une livrée inconnue est oubliée', () => {
    expect(normalizeData({ version: 1, story: { hide: ['mot', 3] }, livery: 'psg' })).toMatchObject({ story: { hide: ['mot'] }, livery: 'psg' })
    expect(normalizeData({ version: 1, story: 'x', livery: 'nope' })).toMatchObject({ story: undefined, livery: undefined })
  })
})

describe('calendrier en dessins', () => {
  const it_ = (title: string, section: 'sorties' | 'travail' = 'sorties') => ({ title, section })
  it('l’emoji écrit devant, sinon celui de la section', () => { expect([it_('🎂 Léa'), it_('🏋️‍♂️ Salle'), it_('Dîner'), it_('Point', 'travail'), it_('2 cafés')].map(signOf)).toEqual(['🎂', '🏋️‍♂️', '🙋', '💼', '🙋']) })
  it('chacun une fois, trois au plus, puis « +n »', () => {
    expect(signs([it_('a'), it_('b'), it_('🎂 c')])).toEqual({ shown: ['🙋', '🎂'], more: 0 })
    expect(signs(['🎂', '🎬', '🍝', '💈', '🎉'].map((e) => it_(`${e} x`)))).toEqual({ shown: ['🎂', '🎬'], more: 3 })
  })
  it('jours de PSG, de course et d’anniversaire', () => {
    const m = specialDays([day, '2026-12-25', '2026-12-26', '2026-04-26'], [match({}), match({ title: 'Lyon – Lens', start: '2026-12-25T20:00' }), match({ section: 'moto', title: 'GP', start: '2026-12-26T14:00' }), match({ start: '2027-01-02T20:00' })])
    expect([...m].map(([k, s]) => [k, s.kind])).toEqual([[day, 'psg'], ['2026-12-26', 'gp'], ['2026-04-26', 'fete']])
  })
  it('un voyage : premier, dernier jour, et sa couleur d’un bout à l’autre', () => {
    const trips = [{ id: 'a', from: '2026-12-29', to: '2027-01-02' }, { id: 'b', from: '2027-02-01', to: '2027-02-01' }] as Trip[]
    const l = ['2026-12-28', '2026-12-29', '2027-01-01', '2027-01-02', '2027-02-01'].map((d) => tripOn(d, trips))
    expect(l.map((x) => x && [x.n, x.first, x.last])).toEqual([undefined, [1, true, false], [4, false, false], [5, false, true], [1, true, true]])
    expect(l[1]!.color === l[3]!.color && l[3]!.color !== l[4]!.color).toBe(true)
  })
})

describe('dessins', () => {
  it('un flacon pour tout parfum, même sans notes ni maison', () => {
    const l = [perfume(), perfume({ brand: '', notes: { top: '', heart: '', base: '' } }), perfume({ brand: '香水', size: 'échantillon' }), perfume({ size: '5 ml' })].map((p) => flacon(p, 0))
    expect(l.every((d) => d.shapes.length > 6 && !JSON.stringify(d).includes('NaN'))).toBe(true)
    expect(l[3].scale).toBeLessThan(l[0].scale)
  })
  it('le jus prend la couleur des notes', () => { expect(juice(perfume({ notes: { top: 'cèdre, santal', heart: 'rose', base: 'vétiver' } }))).toEqual(['#b98555', '#ec5f92']) })
  it('la silhouette suit le nom', () => {
    expect([wear('Samba'), wear('Jordan 1 High'), wear('Jordan 1 Low'), wear('New Balance 2002R'), wear('Hoodie', 'haut'), wear('Débardeur', 'haut'), wear('Jean', 'bas'), wear('Short', 'bas'), wear('Bomber', 'veste'), wear('Casquette', 'accessoire'), wear('Sacoche', 'accessoire')].map(formOf))
      .toEqual(['basse', 'haute', 'basse', 'running', 'hoodie', 'debardeur', 'pantalon', 'short', 'veste', 'casquette', 'sac'])
    expect([wear('Cardigan gris', 'pull'), wear('Pull col V', 'pull'), wear('Maille', 'pull'), wear('Gilet', 'haut')].map(formOf)).toEqual(['cardigan', 'pull', 'pull', 'cardigan'])
  })
  it('un accessoire a son dessin, et l’inconnu une étiquette plutôt qu’un sac', () => {
    const l = ['Cravate noir', 'Nœud papillon', 'Ceinture', 'Écharpe grise', 'Foulard', 'Chaussettes', 'Bonnet', 'Lunettes', 'Montre', 'Gants', 'Bague'].map((n) => wear(n, 'accessoire'))
    expect(l.map(formOf)).toEqual(['cravate', 'papillon', 'ceinture', 'echarpe', 'echarpe', 'chaussettes', 'bonnet', 'lunettes', 'montre', 'etiquette', 'etiquette'])
    expect(l.every((w) => !/NaN|undefined/.test(JSON.stringify(piece(w))))).toBe(true)
  })
  it('les couleurs notées, un coloris connu, sinon gris', () => {
    expect([colorsOf(wear('Samba', 'sneakers', 'noir/blanc')), colorsOf(wear('Jordan 1 Chicago')), colorsOf(wear('Jordan 4', 'sneakers', 'bred'))].map((x) => x[0])).toEqual(['#17181c', '#d42a32', '#1b1c20'])
    expect([tints('gris foncé'), tints('Chicago'), tints('multicolore'), tints('rouge et blanc')]).toEqual([['#54575d'], [], ['#f3cf2f', '#d42a32'], ['#d42a32', '#ffffff']])
    expect(piece(wear('Truc')).shapes.every((s) => !s.d?.includes('NaN') && s.fill)).toBe(true)
  })
  it('une affiche par section', () => { expect(SECTIONS.filter((s) => enseigne(s.id).shapes.length < 2)).toEqual([]) })
})
