import { useState } from 'react'
import { uid } from '../store'
import { Check, Choice, Empty, Field, FormButtons, Tabs, Tap } from '../components'
import { Icon } from '../icons'
import { addDays, dayKey, dayLabel, keyToDate, today } from '../dates'
import { useTasks } from '../tasks'
import { useItemEditor } from '../ItemEditor'
import { useWork } from '../useWork'
import { TaskForm, duree } from '../forms/TaskForm'
import { Bridges } from '../forms/Bridges'
import { LeaveList } from '../forms/LeaveRange'
import { dayAvailability, daysText, halfOff, isLeave, isWorkday, leaveBalances, leaveLabelOf, leaveMark, leaveOn, meetingOn, statusOf, type DayStatus, type Half, type WorkMeeting, withStatus, worksAt } from '../work'

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const NTH: Record<string, string> = { '': 'Chaque', '1': '1er', '2': '2e', '3': '3e', '4': '4e', '-1': 'Dernier' }
const ruleLabel = (m: WorkMeeting) => m.nth ? `${NTH[String(m.nth)]} ${WEEKDAYS[m.weekday]} du mois` : `Chaque ${WEEKDAYS[m.weekday]}`


function DayStatusPicker({ date }: { date: string }) {
  const [w, set] = useWork()
  if (!isWorkday(date)) return <p className="muted">{dayAvailability(w, date)}</p>
  const off = halfOff(w, date), full = leaveOn(w, date) === 1
  // Une demi-journée posée se montre par ce qui est posé ; RTT et congé le même jour n'est ni l'un ni l'autre
  const cur = full && w.days[date].includes('/') ? 'both' : off?.kind ?? statusOf(w, date)!
  const choose = (s: DayStatus | 'both') => { if (s !== 'both') set((x) => withStatus(x, { [date]: isLeave(s) ? leaveMark(x, date, s, off?.half) : s })) }
  const half = (h: 'all' | Half) => set((x) => withStatus(x, { [date]: leaveMark(x, date, cur === 'conge' ? 'conge' : 'rtt', h === 'all' ? undefined : h) }))
  const meetings = w.meetings.filter((m) => worksAt(w, date, m.start) && meetingOn(m, date))
  return (
    <>
      <Tabs options={[['bureau', '💼 Bureau'], ['tt', '🏠 Télétravail'], ['conge', '🌴 Congé'], ['rtt', '🌴 RTT']]} value={cur} onChange={choose} />
      {(off || full) && <Choice options={[['all', 'Journée'], ['am', 'Matin'], ['pm', 'Après-midi']]} value={off?.half ?? 'all'} onChange={half} />}
      {(off || cur === 'both') && <p className="muted">{off ? dayAvailability(w, date) : leaveLabelOf(w, date)}</p>}
      {meetings.length > 0 && <p className="muted">{meetings.map((m) => <span key={m.id} style={{ display: 'block' }}>👥 {m.start}{m.end ? `–${m.end}` : ''} {m.title}</span>)}</p>}
    </>
  )
}


function Counters() {
  const [w, set] = useWork()
  const [open, setOpen] = useState(false)
  const b = leaveBalances(w, today())
  const num = (v: number, f: (n: number) => void) => <input type="number" step="0.01" value={v} onChange={(e) => f(+e.target.value)} />
  return (
    <div className="card">
      <div className="row">
        <span className="grow">🌴 Congés : <b>{daysText(b.cp.solde)} j</b>{b.cp.poses ? <small className="muted"> · {daysText(b.cp.prevu)} après {daysText(b.cp.poses)} posé{b.cp.poses >= 2 ? 's' : ''}</small> : null}</span>
      </div>
      <div className="row">
        <span className="grow">⏱️ RTT {b.rtt.year} : <b>{daysText(b.rtt.solde)} j</b><small className="muted"> (perdus au 1er janvier)</small>{b.rtt.poses ? <small className="muted"> · {daysText(b.rtt.prevu)} après {daysText(b.rtt.poses)} posé{b.rtt.poses >= 2 ? 's' : ''}</small> : null}</span>
        <button className="link" aria-label="Réglages des compteurs" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="gear" size={20} /></button>
      </div>
      {open && (
        <div className="stack">
          <label>Journée <input type="time" value={w.start} onChange={(e) => e.target.value && set((x) => ({ ...x, start: e.target.value }))} /> → <input type="time" value={w.end} onChange={(e) => e.target.value && set((x) => ({ ...x, end: e.target.value }))} /></label>
          <label>Solde congés {num(w.cp.base, (n) => set((x) => ({ ...x, cp: { ...x.cp, base: n } })))} au <input type="date" value={w.cp.baseDate} onChange={(e) => e.target.value && set((x) => ({ ...x, cp: { ...x.cp, baseDate: e.target.value } }))} /></label>
          <label>Acquis par mois {num(w.cp.perMonth, (n) => set((x) => ({ ...x, cp: { ...x.cp, perMonth: n } })))}</label>
          <label>RTT acquis par mois {num(w.rtt.perMonth, (n) => set((x) => ({ ...x, rtt: { ...x.rtt, perMonth: n } })))}</label>
          <label>RTT déjà pris cette année {num(w.rtt.taken, (n) => set((x) => ({ ...x, rtt: { ...x.rtt, taken: n } })))} au <input type="date" value={w.rtt.baseDate} onChange={(e) => e.target.value && set((x) => ({ ...x, rtt: { ...x.rtt, baseDate: e.target.value } }))} /></label>
          <small className="muted">Les jours marqués Congé / RTT après ces dates sont décomptés automatiquement ; congés s’ajoutent le 1er de chaque mois (mois écoulé), RTT au début de chaque mois et repartent de zéro en janvier.</small>
        </div>
      )}
    </div>
  )
}

type Rule = Pick<WorkMeeting, 'title' | 'weekday' | 'nth' | 'start' | 'end'>
/** Règle d'une réunion qui revient : ajout, ou modification (`onDelete`) pour toutes les fois */
function RuleForm({ initial, onSave, onCancel, onDelete }: { initial: Rule; onSave: (r: Rule) => void; onCancel: () => void; onDelete?: () => void }) {
  const [r, setR] = useState(initial)
  const put = (p: Partial<Rule>) => setR((x) => ({ ...x, ...p }))
  return (
    <form className="card form" onSubmit={(e) => { e.preventDefault(); if (r.title.trim()) onSave({ ...r, title: r.title.trim(), end: r.end || undefined }) }}>
      <Field label="Titre"><input value={r.title} autoFocus onChange={(e) => put({ title: e.target.value })} placeholder="Ex. Point d’équipe" /></Field>
      <div className="row">
        <select aria-label="Se répète" value={r.nth ?? ''} onChange={(e) => put({ nth: e.target.value ? +e.target.value : undefined })}>{Object.entries(NTH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Jour" value={r.weekday} onChange={(e) => put({ weekday: +e.target.value })}>{[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}</select>
      </div>
      <div className="row">
        <label className="grow">Début <input type="time" value={r.start} onChange={(e) => e.target.value && put({ start: e.target.value })} /></label>
        <label className="grow">Fin <input type="time" value={r.end ?? ''} onChange={(e) => put({ end: e.target.value })} /></label>
      </div>
      <FormButtons off={!r.title.trim()} onCancel={onCancel} onDelete={onDelete} />
      {!onDelete && <button type="button" className="link" onClick={onCancel}>Annuler</button>}
    </form>
  )
}

function Meetings() {
  const [w, set] = useWork()
  /** Réunion ouverte, ou 'new' */
  const [open, setOpen] = useState<string | null>(null)
  const change = (fn: (m: WorkMeeting[]) => WorkMeeting[], undo?: string) => { set((x) => ({ ...x, meetings: fn(x.meetings) }), undo); setOpen(null) }
  const close = () => setOpen(null)
  return (
    <>
      <div className="day-head"><h2 className="day">Réunions récurrentes</h2>{open !== 'new' && <button className="link" onClick={() => setOpen('new')}>+ Ajouter</button>}</div>
      {open === 'new' && <RuleForm initial={{ title: '', weekday: 1, start: '10:00', end: '11:00' }} onCancel={close} onSave={(r) => change((l) => [...l, { id: uid(), ...r }])} />}
      {w.meetings.length > 0 && (
        <ul className="tasks">
          {w.meetings.map((m) => (open === m.id ? (
            <li key={m.id} className="in-form"><RuleForm initial={m} onCancel={close} onSave={(r) => change((l) => l.map((y) => (y.id === m.id ? { ...y, ...r } : y)))} onDelete={() => change((l) => l.filter((y) => y.id !== m.id), 'Réunion supprimée')} /></li>
          ) : (
            <li key={m.id} className="taps">
              <span className="grow"><Tap act={() => setOpen(m.id)}>👥 {m.title}</Tap><small className="muted" style={{ display: 'block' }}>{ruleLabel(m)} · {m.start}{m.end ? `–${m.end}` : ''}
                {Object.keys(m.exceptions ?? {}).length > 0 && <> · {Object.keys(m.exceptions!).length} exception(s) <button className="link over" onClick={() => set((x) => ({ ...x, meetings: x.meetings.map((y) => (y.id === m.id ? { ...y, exceptions: {} } : y)) }))}>tout rétablir</button></>}</small></span>
            </li>
          )))}
        </ul>
      )}
    </>
  )
}


export default function Travail() {
  const { tasks: all, toggle } = useTasks()
  const [date, setDate] = useState(today())
  const editor = useItemEditor()
  const list = all.filter((t) => t.date === date).sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'))
  const go = (n: number) => setDate(dayKey(addDays(keyToDate(date), n)))

  return (
    <>
      <div className="row">
        <button className="round" aria-label="Jour précédent" onClick={() => go(-1)}><Icon name="left" /></button>
        <strong className="grow center">{dayLabel(keyToDate(date))}</strong>
        <button className="round" aria-label="Jour suivant" onClick={() => go(1)}><Icon name="right" /></button>
      </div>
      <DayStatusPicker date={date} />
      <TaskForm log key={date} date={date} setDate={setDate} />
      {list.length ? (
        <ul className="tasks">
          {list.map((t) => (
            <li key={t.id} className="taps">
              <Check done={t.done} toggle={() => toggle(t.id)} />
              <span className="grow">
                {t.start && <small className="muted">{t.start}{t.end ? `–${t.end}` : ''}{duree(t.start, t.end) ? ` · ${duree(t.start, t.end)}` : ''} </small>}
                <Tap act={() => editor.open(t.id)}>{t.text}</Tap>
                {t.note && <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{t.note}</small>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Aucune tâche ce jour‑là.</Empty>
      )}
      <button type="button" className="add-wide" onClick={() => editor.create('conges', date)}>🌴 Poser des congés</button>
      <LeaveList onOpen={(d) => editor.create('conges', d)} />
      <Bridges />
      <h2 className="day">Compteurs</h2>
      <Counters />
      <Meetings />
    </>
  )
}
