import { describe, expect, it } from 'vitest'
import { emptyData, normalizeData } from './data'
import type { Show } from './episodes'
import { homeCards } from './homeCards'
import { monthRecap } from './monthRecap'
import { isBack, resumeAt, seasonDone, shelfOf } from './progress'
import { announced, bySequel, finish, keepSequels, sequelLabel } from './sequels'
import type { Media } from './types'

const D = '2027-01-04'
const shows: Show[] = [
  ['Severance', '', 2022, [['2027-01-10', 3, 1], ['2027-01-17', 3, 2]]],
  ['Lupin', '', 2021, [['2027-01-08', 4, 5], ['2027-03-01', 5, 1]]],
  ['Nouvelle', '', 2027, [['2027-02-01', 1, 1]]],
]
const m = (title: string, p: Partial<Media> = {}): Media => ({ id: title, kind: 'serie', title, status: 'termine', finishedAt: '2026-12-20', ...p })
const S3 = { season: 3, day: '2027-01-10' }

describe('la suite annoncée', () => {
  it('le début de la saison d’après', () => {
    expect([announced(m('Severance'), shows, D), announced(m('Severance', { progress: 'S2E10' }), shows, D)]).toEqual([S3, S3])
  })
  it('jamais une saison déjà vue, ni la première, ni un film', () => {
    expect([announced(m('Severance', { progress: 'S3E9' }), shows, D), announced(m('Nouvelle'), shows, D), announced(m('Severance', { kind: 'film' }), shows, D), announced(m('Inconnue'), shows, D)]).toEqual(Array(4).fill(undefined))
  })
  it('« Saison suivante » déjà touchée : la 3 reste à voir', () => {
    expect([seasonDone('S3E1'), seasonDone('S3E01'), seasonDone('S3E11'), seasonDone('Saison 2'), seasonDone('épisode 4'), seasonDone()]).toEqual([2, 2, 3, 2, 0, 0])
    expect(announced(m('Severance', { progress: 'S3E1' }), shows, D)).toEqual(S3)
  })
  it('déjà en cours de diffusion : seulement si on sait quelle saison est finie', () => {
    expect([announced(m('Lupin', { progress: 'S3E7' }), shows, D), announced(m('Lupin'), shows, D)]).toEqual([{ season: 4, running: true }, { season: 5, day: '2027-03-01' }])
  })
})

describe('finir une série', () => {
  it('suite annoncée : en attente toute seule ; sinon terminée, ou en attente si on le demande', () => {
    const now = (t: string, wait?: boolean) => finish(m(t, { status: 'en-cours', finishedAt: undefined }), shows, D, wait)
    expect(now('Severance')).toEqual({ status: 'termine', finishedAt: D, sequel: S3 })
    expect([now('Inconnue').sequel, now('Inconnue', true).sequel]).toEqual([undefined, {}])
    expect(shelfOf(m('Inconnue', now('Inconnue', true)))).toBe('attente')
  })
  it('déjà terminée : la date de fin ne bouge pas', () => { expect(finish(m('Inconnue'), shows, D, true)).toEqual({ status: 'termine', sequel: {} }) })
  it('un film ne peut pas attendre', () => { expect(shelfOf(m('Dune', { kind: 'film', sequel: {} }))).toBe('termine') })
})

describe('chaque jour', () => {
  const day = (l: Media[], d = D, s = shows) => keepSequels(l, s, d).map((x) => x.sequel)
  it('une suite annoncée depuis met la série en attente ; rien à dire = même tableau', () => {
    expect(day([m('Severance'), m('Inconnue'), m('Severance', { status: 'en-cours' })])).toEqual([S3, undefined, undefined])
    for (const l of [[m('Severance', { sequel: S3 })], [m('Severance', { sequel: false })], [m('Inconnue', { sequel: {} })], [m('Inconnue')]]) expect(keepSequels(l, shows, D)).toBe(l)
  })
  it('date déplacée, puis retirée', () => {
    expect(day([m('Severance', { sequel: { season: 3, day: '2027-01-06' } })])).toEqual([S3])
    expect(day([m('Inconnue', { sequel: { season: 2, day: '2027-02-02' } })])).toEqual([{ season: 2, day: undefined }])
  })
  it('sortie : gardée même quand le programme n’en parle plus', () => { const l = [m('Severance', { sequel: S3 })]; expect(keepSequels(l, shows, '2027-02-20')).toBe(l) })
  it('programme pas lu : ne rien conclure', () => { const l = [m('Severance', { sequel: S3 })]; expect(keepSequels(l, [], D)).toBe(l) })
})

describe('affichage', () => {
  it('ce qu’on en dit', () => {
    const say = (sequel: Media['sequel'], d = D) => sequelLabel(m('x', { sequel }), d)
    expect([say(S3), say(S3, '2027-01-10'), say(S3, '2027-01-12'), say({}), say({ season: 3 }), say({ season: 4, running: true })])
      .toEqual(['Saison 3 : le 10 janvier, dans 6 jours', 'Saison 3 : sortie aujourd’hui', 'Saison 3 : sortie il y a 2 jours', 'Pas encore de date connue', 'Saison 3 : pas encore de date', 'Saison 4 : déjà commencée'])
  })
  it('reprendre : la saison d’après la dernière vue, même si une autre est sortie depuis', () => {
    const at = (progress?: string) => resumeAt(m('x', { progress, sequel: { season: 4, day: D } }))
    expect([at('S2E10'), at('S3E1'), at(), resumeAt(m('x', { sequel: {} }))]).toEqual(['S3E1', 'S3E1', 'S4E1', undefined])
  })
  it('ordre : sorties, puis les plus proches, sans date à la fin', () => {
    const l = [m('sans', { sequel: {} }), m('loin', { sequel: { day: '2027-03-01' } }), m('sortie', { sequel: { day: '2027-01-02' } }), m('proche', { sequel: S3 })]
    expect(l.sort(bySequel(D)).map((x) => x.title)).toEqual(['sortie', 'proche', 'loin', 'sans'])
  })
  it('accueil : les séries en cours, et une suite pendant ses deux premières semaines', () => {
    const medias = [m('Severance', { sequel: S3 }), m('Lupin', { status: 'en-cours' }), m('Dune', { kind: 'film', status: 'en-cours' })]
    const at = (d: string) => homeCards({ data: { ...emptyData(), medias }, sports: [], now: new Date(`${d}T12:00`), asked: 0, backup: {} }).below.flatMap((c) => (c.id === 'serie' ? [c.back?.title ?? c.watching!.map((x) => x.title).join()] : []))
    expect([at('2027-01-09'), at('2027-01-10'), at('2027-01-24'), at('2027-01-25')]).toEqual([['Lupin'], ['Severance', 'Lupin'], ['Severance', 'Lupin'], ['Lupin']])
    expect(isBack(medias[0], '2027-01-25')).toBe(true)
  })
})

it('une fiche abîmée se répare ; « je n’attends plus » est gardé', () => {
  const fix = (sequel: unknown) => normalizeData({ version: 1, medias: [{ id: 'a', kind: 'serie', title: 'x', status: 'termine', sequel }] }, D).medias[0].sequel
  expect([fix(false), fix(undefined), fix({ season: 'x', day: 'demain' }), fix(S3)]).toEqual([false, undefined, {}, S3])
})

it('une saison reprise compte toujours dans le mois où l’autre a été finie', () => {
  const at = (p: Partial<Media>) => monthRecap({ ...emptyData(), medias: [m('Severance', p)] }, [], '2026-12', D).medias.series
  expect([at({ sequel: S3 }), at({ status: 'en-cours', progress: 'S3E1' })]).toEqual([1, 1])
})
