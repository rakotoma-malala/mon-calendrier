import { describe, expect, it } from 'vitest'
import { availability, occurrence, meetingItemId, parseMeetingItemId, dayAvailability, defaultWork, holidays, leaveOn, leavePeriods, normalizeWork, placeMark, planCount, planLabel, planLeave, leaveBalances, meetingOn, statusOf, wishOf, withStatus, workItems, type WorkSettings } from './work'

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

describe('demi-journées', () => {
  // Vacances du 21 au 31 décembre 2026 : 8 jours ouvrés, Noël exclu
  const noel = withStatus(w(), planLeave(w(), '2026-12-21', '2026-12-31', { rtt: 4.5 }))

  it('4,5 RTT et 3,5 congés sur 8 jours : les compteurs suivent', () => {
    expect(noel.days['2026-12-28']).toBe('rtt/conge')
    expect(planCount(noel.days)).toEqual({ rtt: 4.5, cp: 3.5 })
    expect(planLabel(noel.days)).toBe('8 jours ouvrés : 4,5 RTT + 3,5 congés')
    const b = leaveBalances(noel, '2026-12-20')
    expect(b.cp).toEqual({ solde: 14.56, prevu: 11.06, poses: 3.5 })
    expect(b.rtt).toMatchObject({ solde: 5, prevu: 0.5, poses: 4.5 })
    expect(leaveBalances(noel, '2026-12-31')).toMatchObject({ cp: { solde: 11.06, poses: 0 }, rtt: { solde: 0.5 } })
  })
  it('rouvrir ces vacances retrouve la même part de RTT, et la changer repart de zéro', () => {
    expect(leavePeriods(noel, '2026-12-29')).toEqual([{ from: '2026-12-21', to: '2026-12-31', rtt: 4.5, cp: 3.5 }])
    expect(wishOf(noel, '2026-12-21', '2026-12-31')).toEqual({ half: undefined, rtt: 4.5 })
    expect(wishOf(noel, '2026-12-18', '2026-12-31')).toBeUndefined() // le 18 est encore travaillé
    expect(planCount(planLeave(noel, '2026-12-21', '2026-12-31', { rtt: 3 }))).toEqual({ rtt: 3, cp: 5 })
    expect(planCount(planLeave(noel, '2026-12-21', '2026-12-31'))).toEqual({ rtt: 5, cp: 3 })
    expect(leavePeriods(noel, '2027-01-01')).toEqual([])
  })
  it('une demi-journée : l’autre moitié se travaille, seule elle est publiée', () => {
    const s = withStatus(w({ days: { '2026-12-16': 'tt' }, meetings: [{ id: 'a', title: 'Matin', start: '10:00', weekday: 2 }, { id: 'b', title: 'Aprem', start: '15:00', weekday: 2 }] }), {
      ...planLeave(w(), '2026-12-15', '2026-12-15', { half: 'pm' }), '2026-12-16': 'rtt/tt',
    })
    expect(s.days['2026-12-15']).toBe('bureau/rtt')
    const on = (d: string) => workItems(s, d, d).map((i) => [i.title, i.start.slice(11), i.end?.slice(11), i.dispo])
    expect(on('2026-12-15')).toEqual([['🌴 RTT l’après-midi', '00:00', undefined, undefined], ['💼 Au travail', '09:00', '13:00', 'busy'], ['👥 Matin', '10:00', undefined, 'busy']])
    expect(on('2026-12-16').slice(1)).toEqual([['🏠 Télétravail', '13:00', '18:00', 'maybe']])
    expect([statusOf(s, '2026-12-15'), leaveOn(s, '2026-12-15'), leaveOn(s, '2026-12-17')]).toEqual(['bureau', 0.5, 0])
    expect(dayAvailability(s, '2026-12-15')).toBe('💼 Au travail 09:00–13:00, 🌴 RTT l’après-midi · libre')
    expect(availability(s, '2026-12-15T10:00')).toBe('💼 Au travail (09:00–13:00)')
    expect(availability(s, '2026-12-15T15:00')).toBe('🌴 RTT l’après-midi · libre')
    expect(availability(s, '2026-12-15T20:00')).toBeNull()
  })
  it('passer en télétravail garde la demi-journée posée ; la poser garde le lieu', () => {
    const s = withStatus(w(), { '2026-12-15': 'bureau/rtt', '2026-12-16': 'tt', '2026-12-17': 'conge' })
    expect([placeMark(s, '2026-12-15', 'tt'), placeMark(s, '2026-12-16', 'bureau'), placeMark(s, '2026-12-17', 'tt')]).toEqual(['tt/rtt', 'bureau', 'tt'])
    expect(planLeave(s, '2026-12-16', '2026-12-16', { half: 'am' })).toEqual({ '2026-12-16': 'rtt/tt' })
  })
  it('un demi RTT restant suffit pour une demi-journée, pas pour une journée', () => {
    const s = withStatus(noel, planLeave(noel, '2026-12-17', '2026-12-17', { half: 'am' }))
    expect(s.days['2026-12-17']).toBe('rtt/bureau')
    expect(leaveBalances(s, '2026-12-31').rtt.solde).toBe(0)
    expect(planLabel(planLeave(noel, '2026-12-17', '2026-12-17'))).toBe('1 jour ouvré : 1 congé')
    expect(planLabel(planLeave(s, '2026-12-18', '2026-12-18', { half: 'pm' }))).toBe('Une demi-journée de congé')
    // Deux demi-journées qui se suivent restent deux lignes
    expect(leavePeriods(withStatus(s, { '2026-12-18': 'bureau/conge' }), '2026-12-17').map((h) => [h.from, h.half ?? ''])).toEqual([['2026-12-17', 'am'], ['2026-12-18', 'pm'], ['2026-12-21', '']])
  })
  describe('recalage demandé : 4,5 RTT dans les vacances de fin 2026, 11,06 congés après', () => {
    const old = (days: WorkSettings['days'], over: object = {}) => ({ start: '09:00', end: '18:00', meetings: [], cp: defaultWork.cp, rtt: defaultWork.rtt, days, ...over })
    const left = (s: WorkSettings) => { const b = leaveBalances(s, '2026-12-29'); return [b.cp.prevu, b.rtt.prevu] }
    const whole = planLeave(w(), '2026-12-21', '2026-12-31')
    const all = (from: string, to: string, kind: 'rtt' | 'conge') => Object.fromEntries(Object.keys(planLeave(w(), from, to)).map((k) => [k, kind]))
    it.each<[string, object]>([
      ['5 RTT + 3 congés', old(whole)],
      ['tout en congés', old(all('2026-12-21', '2026-12-31', 'conge'))],
      ['tout en RTT', old(all('2026-12-21', '2026-12-31', 'rtt'))],
      ['déjà passé par la première correction', { ...old(noel.days), halves: true }],
      ['vacances plus courtes', old(planLeave(w(), '2026-12-24', '2026-12-31'))],
      ['jusqu’en janvier', old(planLeave(w(), '2026-12-23', '2027-01-08'))],
      ['solde déjà changé à la main', old(whole, { cp: { base: 14.56, baseDate: '2026-12-20', perMonth: 2.08 } })],
    ])('%s', (_, before) => {
      const s = normalizeWork(before)
      expect(left(s)).toEqual([11.06, 0.5])
      expect(leavePeriods(s, '2026-12-29')[0].rtt).toBe(4.5)
      expect(normalizeWork(s)).toEqual(s) // une seule fois
    })
    it('le reste ne bouge pas : un RTT isolé, les congés de plus tard, ce qui est changé ensuite', () => {
      const s = normalizeWork(old({ ...whole, '2026-12-17': 'rtt', '2027-02-12': 'conge' }))
      expect([s.days['2026-12-17'], s.days['2027-02-12'], s.days['2026-12-28'], s.cp.base]).toEqual(['rtt', 'conge', 'rtt/conge', 12.48])
      const back = withStatus(s, planLeave(s, '2026-12-21', '2026-12-31', { rtt: 5 }))
      expect(normalizeWork(back)).toEqual(back)
    })
    it('app neuve : rien à recaler', () => expect(normalizeWork(undefined)).toEqual(defaultWork))
  })
  it('une note illisible est ignorée', () => {
    expect(normalizeWork({ days: { '2026-12-16': 'rtt/rtt/rtt', '2026-12-17': 'plage', 'demain': 'rtt', '2026-12-18': 'tt/conge' } }).days).toEqual({ '2026-12-18': 'tt/conge' })
  })
})
