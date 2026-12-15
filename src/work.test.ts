import { describe, expect, it } from 'vitest'
import { occurrence, meetingItemId, parseMeetingItemId, dayAvailability, defaultWork, holidays, normalizeWork, planLeave, leaveBalances, meetingOn, statusOf, withStatus, workItems, type WorkSettings } from './work'

const w = (p: Partial<WorkSettings> = {}): WorkSettings => ({ ...defaultWork, ...p })

describe('travail', () => {
  it('jours fériés 2027 (Pâques le 28 mars)', () => {
    const h = holidays(2027)
    expect(h['2027-03-29']).toBe('Lundi de Pâques')
    expect(h['2027-05-06']).toBe('Ascension')
    expect(h['2027-05-17']).toBe('Lundi de Pentecôte')
  })
  it('statut : week-end, férié, bureau, télétravail', () => {
    const s = w({ days: { '2026-12-16': 'tt' } })
    expect(statusOf(s, '2026-12-19')).toBeNull() // samedi
    expect(statusOf(s, '2026-12-25')).toBeNull() // Noël
    expect(statusOf(s, '2026-12-15')).toBe('bureau')
    expect(statusOf(s, '2026-12-16')).toBe('tt')
  })
  it('réunions : chaque lundi, 1er jeudi, dernier vendredi', () => {
    expect(meetingOn({ id: 'a', title: '', start: '10:00', weekday: 1 }, '2026-12-14')).toBe(true)
    const jeudi = { id: 'b', title: '', start: '10:00', weekday: 4, nth: 1 }
    expect(meetingOn(jeudi, '2026-12-03')).toBe(true)
    expect(meetingOn(jeudi, '2026-12-10')).toBe(false)
    const dernier = { id: 'c', title: '', start: '10:00', weekday: 5, nth: -1 }
    expect(meetingOn(dernier, '2026-12-25')).toBe(true)
    expect(meetingOn(dernier, '2026-12-18')).toBe(false)
  })
  it('agenda : pas de réunion un jour de congé ; journée 9h–18h sinon', () => {
    const s = w({ days: { '2026-12-21': 'conge' }, meetings: [{ id: 'm', title: 'Point', start: '10:00', weekday: 1 }] })
    const items = workItems(s, '2026-12-14', '2026-12-21')
    expect(items.filter((i) => i.title.includes('Point')).map((i) => i.start)).toEqual(['2026-12-14T10:00'])
    expect(items.find((i) => i.id === 'work-2026-12-21')!.allDay).toBe(true)
    expect(items.find((i) => i.id === 'work-2026-12-15')!.end).toBe('2026-12-15T18:00')
  })
  it('compteurs : CP acquis chaque mois, RTT de l’année', () => {
    const s = w({ days: { '2026-12-16': 'rtt', '2026-12-28': 'conge', '2026-12-29': 'conge', '2027-01-04': 'rtt' } })
    const now = leaveBalances(s, '2026-12-17')
    expect(now.cp).toEqual({ solde: 14.56, prevu: 12.56, poses: 2 })
    expect(now.rtt).toMatchObject({ solde: 4, prevu: 4, poses: 0 }) // 12 × 0,75 − 4 − 16/12 ; le 4/1 compte pour 2027
    const jan = leaveBalances(s, '2027-01-05')
    expect(jan.cp.solde).toBe(14.64) // 12.48 + 2×2.08 − 2
    expect(jan.rtt).toMatchObject({ year: '2027', solde: -0.25 }) // remis à zéro : 0,75 − 4/1
  })
})

describe('réglages et dispo', () => {
  it('normalizeWork : défauts et ancien format RTT remplacé', () => {
    expect(normalizeWork(undefined)).toEqual(defaultWork)
    const old = normalizeWork({ days: { '2026-12-16': 'tt' }, rtt: { perYear: 9, taken: 4, baseDate: '2026-12-15' } })
    expect(old.rtt).toEqual(defaultWork.rtt)
    expect(old.days).toEqual({ '2026-12-16': 'tt' })
    expect(old.meetings).toEqual([])
  })
  it('dayAvailability', () => {
    const s = w({ days: { '2026-12-16': 'tt', '2026-12-17': 'rtt' } })
    expect(dayAvailability(s, '2026-12-15')).toBe('💼 Au travail 09:00–18:00')
    expect(dayAvailability(s, '2026-12-16')).toBe('🏠 Télétravail 09:00–18:00 · possiblement libre')
    expect(dayAvailability(s, '2026-12-17')).toBe('🌴 RTT · libre')
    expect(dayAvailability(s, '2026-12-19')).toBe('😎 Week-end · libre')
    expect(dayAvailability(s, '2026-12-25')).toBe('🎉 Férié (Noël) · libre')
  })
})

describe('poser une plage', () => {
  it('RTT tant qu’il en reste, puis congés ; week-end ignoré', () => {
    // décembre 2026 : 9 acquis − 4 pris = 5 RTT
    const plan = planLeave(w(), '2026-12-16', '2026-12-31')
    const v = Object.entries(plan)
    expect(v.length).toBe(11) // 16→31 : 11 jours ouvrés (Noël exclu)
    expect(v.filter(([, x]) => x === 'rtt').map(([k]) => k)).toEqual(['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22'])
    expect(v.filter(([, x]) => x === 'conge').length).toBe(6)
  })
  it('janvier : 0,75 acquis → congés', () => {
    expect(Object.values(planLeave(w(), '2027-01-04', '2027-01-05'))).toEqual(['conge', 'conge'])
  })
})

describe('compteur RTT commun', () => {
  it('après avoir posé une plage, les compteurs ne passent pas sous zéro RTT', () => {
    const base = w()
    const s = { ...base, days: { ...base.days, ...planLeave(base, '2026-12-16', '2026-12-31') } }
    expect(leaveBalances(s, '2026-12-15').rtt.prevu).toBe(0)
  })
})

describe('exception de réunion', () => {
  it('modifier ou annuler une seule occurrence', () => {
    const m = { id: 'abc-1', title: 'Point', start: '10:00', end: '11:00', weekday: 1, exceptions: { '2026-12-14': { start: '14:00', end: '15:00' }, '2026-12-21': { cancelled: true } } }
    expect(occurrence(m, '2026-12-14')).toMatchObject({ start: '14:00', end: '15:00', title: 'Point', changed: true })
    expect(occurrence(m, '2026-12-21')).toBeNull()
    expect(occurrence(m, '2026-12-28')).toMatchObject({ start: '10:00', changed: false })
    expect(parseMeetingItemId(meetingItemId('abc-1', '2026-12-14'))).toEqual({ id: 'abc-1', date: '2026-12-14' })
  })
})

describe('withStatus', () => {
  it('bureau efface le jour, les autres statuts sont enregistrés', () => {
    const w = normalizeWork({ days: { '2026-12-16': 'tt', '2026-12-17': 'conge' } })
    const r = withStatus(w, { '2026-12-16': 'bureau', '2026-12-18': 'rtt' })
    expect(r.days).toEqual({ '2026-12-17': 'conge', '2026-12-18': 'rtt' })
    expect(w.days['2026-12-16']).toBe('tt')
  })
})
