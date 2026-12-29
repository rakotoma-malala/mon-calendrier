/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { buildAgenda } from './agenda'
import { blockHours, busySlots, clashes, dayBar, dayBlocks, openBlocks, slotState, twoHours, vipBlocks, workLikeSpan } from './share'
import { defaultWork, workItems } from './work'

describe('partage occupé / libre', () => {
  const w = { ...defaultWork, days: { '2026-12-16': 'tt' as const, '2026-12-17': 'conge' as const }, meetings: [{ id: 'm1', title: 'Point secret', start: '10:00', end: '11:00', weekday: 1 }] }
  const agenda = buildAgenda({
    events: [{ id: 'e1', section: 'sorties', title: 'Resto avec Léa', start: new Date('2026-12-19T20:00').toISOString(), end: new Date('2026-12-19T22:00').toISOString() }],
    tasks: [{ id: 't1', date: '2026-12-18', text: 'Rapport', done: false, start: '14:00', end: '15:00' }],
    extra: workItems(w, '2026-12-14', '2027-02-01'),
  })
  const slots = busySlots(agenda.items, new Date('2026-12-15T08:00'))
  const at = (d: string) => slots.filter((s) => s.s.startsWith(new Date(`${d}T12:00`).toISOString().slice(0, 10)) || new Date(s.s).getDate() === +d.slice(8))

  it('bureau occupé, télétravail peut-être, congé libre, tâches ignorées', () => {
    expect(at('2026-12-15').map((s) => s.k)).toEqual(['busy'])
    expect(at('2026-12-16').map((s) => s.k)).toEqual(['maybe'])
    expect(at('2026-12-17')).toEqual([])
    expect(at('2026-12-18').map((s) => s.k)).toEqual(['busy']) // journée de bureau seulement, pas la tâche
    expect(at('2026-12-19').map((s) => s.k)).toEqual(['busy']) // samedi : l'événement perso
  })
  it('demi-journée posée : seule la moitié travaillée est occupée, sans un mot de plus', () => {
    const half = buildAgenda({ events: [], tasks: [], extra: workItems({ ...defaultWork, days: { '2026-12-16': 'rtt/bureau', '2026-12-17': 'tt/conge' } }, '2026-12-16', '2026-12-17') })
    const t = (d: string) => new Date(d).toISOString()
    expect(busySlots(half.items, new Date('2026-12-15T08:00'))).toEqual([{ s: t('2026-12-16T13:00'), e: t('2026-12-16T18:00'), k: 'busy' }, { s: t('2026-12-17T09:00'), e: t('2026-12-17T13:00'), k: 'maybe' }])
  })
  it('aucun texte publié ; 4 semaines maximum', () => {
    expect(JSON.stringify(slots)).not.toMatch(/Léa|Point|Rapport|Resto/)
    expect(Object.keys(slots[0]).sort()).toEqual(['e', 'k', 's'])
    expect(slots.every((s) => new Date(s.s) < new Date('2027-01-13T00:00'))).toBe(true)
  })
  it('état d’un créneau demandé', () => {
    expect(slotState(slots, new Date('2026-12-15T10:00'), new Date('2026-12-15T11:00'))).toBe('busy')
    expect(slotState(slots, new Date('2026-12-16T10:00'), new Date('2026-12-16T11:00'))).toBe('maybe')
    expect(slotState(slots, new Date('2026-12-17T10:00'), new Date('2026-12-17T11:00'))).toBe('free')
  })
})

describe('créneau déjà demandé', () => {
  it('pending passe avant peut-être, après occupé', () => {
    const s = [{ s: '2026-12-16T18:00:00.000Z', e: '2026-12-16T19:00:00.000Z', k: 'pending' as const }]
    expect(slotState(s, new Date('2026-12-16T18:30:00Z'), new Date('2026-12-16T19:30:00Z'))).toBe('pending')
    expect(slotState(s, new Date('2026-12-16T19:00:00Z'), new Date('2026-12-16T20:00:00Z'))).toBe('free')
  })
})

describe('dispo portée par l’élément', () => {
  it('le libellé ne compte pas, seule `dispo` décide', () => {
    const at = '2026-12-16T10:00:00.000Z'
    const items = [
      { id: 'a', section: 'travail' as const, title: '🏠 Télétravail', start: at, end: '2026-12-16T11:00:00.000Z', dispo: 'busy' as const },
      { id: 'b', section: 'sorties' as const, title: 'Resto', start: at },
    ]
    expect(busySlots(items, new Date('2026-12-15T08:00')).map((s) => s.k)).toEqual(['busy'])
  })
})

describe('créneaux proposés (blocs de 4 h)', () => {
  const key = '2026-12-18'
  const at = (h: string) => new Date(`${key}T${h}`).toISOString()
  const before = new Date('2026-12-17T12:00')
  it('journée libre : 6 blocs complets, le dernier finit à 23:59', () => {
    const b = openBlocks([], key, before)
    expect(b.map((x) => x.h)).toEqual([0, 4, 8, 12, 16, 20])
    expect(b.every((x) => x.full && x.k === 'free')).toBe(true)
    expect(b[5]).toMatchObject({ start: '20:00', end: '23:59', label: '→ 00h' })
    expect(blockHours(b)).toBe(24)
  })
  it('bloc à moitié occupé : la plus grande plage libre ; bloc plein : absent', () => {
    const b = openBlocks([{ s: at('09:00'), e: at('18:00'), k: 'busy' }, { s: at('19:00'), e: at('20:00'), k: 'pending' }], key, before)
    expect(b.map((x) => x.h)).toEqual([0, 4, 8, 16, 20])
    expect(b.find((x) => x.h === 8)).toMatchObject({ start: '08:00', end: '09:00', full: false })
    expect(b.find((x) => x.h === 16)).toMatchObject({ start: '18:00', end: '20:00', k: 'pending' })
  })
  it('aujourd’hui : rien dans le passé, début arrondi au quart d’heure', () => {
    const b = openBlocks([], key, new Date(`${key}T13:07`))
    expect(b[0]).toMatchObject({ h: 12, start: '13:15', end: '16:00' })
  })
  it('moins de 30 min de libre : pas proposé', () => {
    const b = openBlocks([{ s: at('08:20'), e: at('12:00'), k: 'busy' }], key, before)
    expect(b.find((x) => x.h === 8)).toBeUndefined()
  })
})

describe('limites du surnom et du petit mot', () => {
  it('le serveur (partage.sql) coupe aux mêmes longueurs que l’app', async () => {
    const { readFileSync } = await import('node:fs')
    const { SHARE_LIMITS } = await import('./share')
    const sql = readFileSync(new URL('../supabase/partage.sql', import.meta.url), 'utf8')
    expect(sql).toContain(`left(trim(p_nick), ${SHARE_LIMITS.nickname})`)
    expect(sql).toContain(`left(trim(p_note), ${SHARE_LIMITS.note})`)
  })
})

describe('événement perso « maybe »', () => {
  it('« maybe » dans le titre (toute casse) → peut-être libre ; sinon occupé', async () => {
    const { persoDispo } = await import('./agenda')
    expect(persoDispo('Apéro maybe')).toBe('maybe')
    expect(persoDispo('MAYBE ciné')).toBe('maybe')
    expect(persoDispo('Dîner')).toBe('busy')
    expect(persoDispo('Maybelline')).toBe('busy')
  })
})

describe('les 6 blocs du jour', () => {
  it('les blocs entièrement pris sont marqués occupés, les blocs passés disparaissent', () => {
    const now = new Date('2026-12-18T09:00')
    const slots = [{ s: new Date('2026-12-18T12:00').toISOString(), e: new Date('2026-12-18T16:00').toISOString(), k: 'busy' as const }]
    const b = dayBlocks(slots, '2026-12-18', now)
    expect(b.map((x) => [x.h, x.k])).toEqual([[8, 'free'], [12, 'busy'], [16, 'free'], [20, 'free']])
    expect(b[1]).toMatchObject({ title: '12h–16h', label: 'occupé' })
  })
})

describe('titre d’un bloc entamé', () => {
  it('bloc 16h pris jusqu’à 18h → affiché « 18h », « → 20h »', () => {
    const now = new Date('2026-12-18T09:00')
    const slots = [{ s: new Date('2026-12-18T09:00').toISOString(), e: new Date('2026-12-18T18:00').toISOString(), k: 'busy' as const }]
    const b = openBlocks(slots, '2026-12-18', now).find((x) => x.h === 16)!
    expect([b.title, b.label]).toEqual(['18h', '→ 20h'])
    expect(openBlocks(slots, '2026-12-18', now).find((x) => x.h === 20)!.label).toBe('→ 00h')
  })
})

describe('journée de travail vue par le visiteur', () => {
  const at = (d: string, h: number) => new Date(`${d}T${String(h).padStart(2, '0')}:00`).toISOString()
  const work = (d: string) => [{ s: at(d, 9), e: at(d, 13), k: 'busy' as const }, { s: at(d, 13), e: at(d, 18), k: 'busy' as const }]
  it('09h–18h un vendredi : reconnue, plages qui se touchent fusionnées', () => {
    expect(workLikeSpan(work('2027-01-08'), '2027-01-08', new Date('2027-01-08T17:59'))).toEqual([540, 1080])
  })
  it('la journée finie, la phrase s’en va', () => {
    expect(workLikeSpan(work('2027-01-08'), '2027-01-08', new Date('2027-01-08T18:00'))).toBeUndefined()
  })
  it('pas le week-end, ni un soir occupé', () => {
    expect(workLikeSpan(work('2027-01-09'), '2027-01-09', new Date('2027-01-01T12:00'))).toBeUndefined()
    expect(workLikeSpan([{ s: at('2027-01-08', 14), e: at('2027-01-08', 23), k: 'busy' }], '2027-01-08', new Date('2027-01-01T12:00'))).toBeUndefined()
  })
  it('le bloc de 12h affiche toute la plage « 09h–18h »', () => {
    const b = dayBlocks(work('2027-01-08'), '2027-01-08', new Date('2027-01-08T00:00'))
    expect(b.find((x) => x.h === 12)).toMatchObject({ title: '09h–18h' })
  })
})

describe('le trait du jour, de 8 h à minuit', () => {
  const key = '2027-01-08', at = (h: string) => new Date(`${key}T${h}`).toISOString()
  it('chaque plage à sa place ; la nuit d’avant 8 h ne compte pas', () => {
    const bar = dayBar([{ s: at('00:00'), e: at('07:00'), k: 'busy' }, { s: at('08:00'), e: at('16:00'), k: 'busy' }, { s: at('20:00'), e: new Date('2027-01-09T00:00').toISOString(), k: 'maybe' }], key, new Date('2027-01-01T12:00'))
    expect(bar).toEqual([{ k: 'busy', from: 0, to: 50 }, { k: 'maybe', from: 75, to: 100 }])
  })
  it('aujourd’hui, ce qui est passé s’efface', () => {
    expect(dayBar([], key, new Date(`${key}T12:00`))).toEqual([{ k: 'gone', from: 0, to: 25 }])
    expect(dayBar([], key, new Date(`${key}T06:00`))).toEqual([])
  })
})

describe('durée proposée', () => {
  it('deux heures, sans dépasser le créneau', () => {
    expect(twoHours('16:00', '20:00')).toBe('18:00')
    expect(twoHours('18:30', '20:00')).toBe('20:00')
    expect(twoHours('20:00', '23:59')).toBe('22:00')
    expect(twoHours('22:30', '23:59')).toBe('23:59')
  })
})

describe('mode VIP : tout se demande', () => {
  const key = '2026-12-18', now = new Date(`${key}T06:00`), at = (h: string) => new Date(`${key}T${h}`).toISOString()
  const all = [{ s: at('00:00'), e: new Date('2026-12-19T00:00').toISOString(), k: 'busy' as const }]
  it('journée complète : fermée aux autres, chaque bloc reste demandable et marqué occupé', () => {
    expect(openBlocks(all, key, now)).toEqual([])
    const b = vipBlocks(all, key, now)
    expect(b.map((x) => [x.start, x.end, x.k])).toEqual([['06:00', '08:00', 'busy'], ['08:00', '12:00', 'busy'], ['12:00', '16:00', 'busy'], ['16:00', '20:00', 'busy'], ['20:00', '23:59', 'busy']])
  })
  it('bloc en partie libre : on propose d’abord ce qui est libre, comme aux autres', () => {
    const slots = [{ s: at('09:00'), e: at('18:00'), k: 'busy' as const }]
    const same = openBlocks(slots, key, now)
    expect(vipBlocks(slots, key, now).filter((x) => x.k !== 'busy')).toEqual(same)
    expect(vipBlocks(slots, key, now).find((x) => x.h === 12)).toMatchObject({ start: '12:00', end: '16:00', k: 'busy' })
  })
  it('côté propriétaire : ce qui est déjà prévu pendant la demande, jamais le télétravail ni ce qui se touche', () => {
    const items = [
      { title: 'Travail', start: at('09:00'), end: at('18:00'), dispo: 'busy' as const },
      { title: 'Télétravail', start: at('09:00'), end: at('18:00'), dispo: 'maybe' as const },
      { title: 'Resto', start: at('20:00'), dispo: 'busy' as const }, // sans fin : une heure
      { title: 'Match', start: at('17:00') },
    ]
    const titles = (a: string, b: string) => clashes(items, at(a), at(b), now).map((i) => i.title)
    expect(titles('17:00', '19:00')).toEqual(['Travail'])
    expect(titles('18:00', '20:00')).toEqual([])
    expect(titles('20:30', '22:00')).toEqual(['Resto'])
  })
})
