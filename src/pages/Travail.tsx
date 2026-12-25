import { useState } from 'react'
import { uid } from '../store'
import { Check, Empty } from '../components'
import { Icon } from '../icons'
import { addDays, dayKey, dayLabel, keyToDate, today } from '../dates'
import type { WorkTask } from '../types'
import { useTasks } from '../tasks'
import { useWork } from '../useWork'
import { TaskForm, duree } from '../forms/TaskForm'
import { Bridges } from '../forms/Bridges'
import { LeaveRange } from '../forms/LeaveRange'
import { dayAvailability, isWorkday, leaveBalances, meetingOn, statusOf, type DayStatus, type WorkMeeting, withStatus } from '../work'

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const NTH: Record<string, string> = { '': 'Chaque', '1': '1er', '2': '2e', '3': '3e', '4': '4e', '-1': 'Dernier' }
const ruleLabel = (m: WorkMeeting) => m.nth ? `${NTH[String(m.nth)]} ${WEEKDAYS[m.weekday]} du mois` : `Chaque ${WEEKDAYS[m.weekday]}`
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })


function DayStatusPicker({ date }: { date: string }) {
  const [w, set] = useWork()
  if (!isWorkday(date)) return <p className="muted">{dayAvailability(w, date)}</p>
  const cur = statusOf(w, date)!
  const choose = (s: DayStatus) => set((x) => withStatus(x, { [date]: s }))
  const meetings = w.meetings.filter((m) => cur !== 'conge' && cur !== 'rtt' && meetingOn(m, date))
  return (
    <>
      <div className="chips wrap">
        {([['bureau', '💼 Bureau'], ['tt', '🏠 Télétravail'], ['conge', '🌴 Congé'], ['rtt', '🌴 RTT']] as const).map(([k, l]) => (
          <button key={k} className={cur === k ? 'on' : ''} onClick={() => choose(k)}>{l}</button>
        ))}
      </div>
      <p className="muted">
        Côté Perso : {dayAvailability(w, date)}
        {meetings.map((m) => <span key={m.id} style={{ display: 'block' }}>👥 {m.start}{m.end ? `–${m.end}` : ''} {m.title}</span>)}
      </p>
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
        <span className="grow">🌴 Congés : <b>{fmt(b.cp.solde)} j</b>{b.cp.poses ? <small className="muted"> · {fmt(b.cp.prevu)} après {b.cp.poses} posé{b.cp.poses > 1 ? 's' : ''}</small> : null}</span>
      </div>
      <div className="row">
        <span className="grow">⏱️ RTT {b.rtt.year} : <b>{fmt(b.rtt.solde)} j</b><small className="muted"> (perdus au 1er janvier)</small>{b.rtt.poses ? <small className="muted"> · {fmt(b.rtt.prevu)} après {b.rtt.poses} posé{b.rtt.poses > 1 ? 's' : ''}</small> : null}</span>
        <button className="link" aria-label="Réglages des compteurs" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="gear" size={20} /></button>
      </div>
      {open && (
        <div className="stack">
          <label>Journée <input type="time" value={w.start} onChange={(e) => e.target.value && set((x) => ({ ...x, start: e.target.value }))} /> → <input type="time" value={w.end} onChange={(e) => e.target.value && set((x) => ({ ...x, end: e.target.value }))} /></label>
          <label>Solde congés {num(w.cp.base, (n) => set((x) => ({ ...x, cp: { ...x.cp, base: n } })))} au <input type="date" value={w.cp.baseDate} onChange={(e) => e.target.value && set((x) => ({ ...x, cp: { ...x.cp, baseDate: e.target.value } }))} /></label>
          <label>Acquis par mois {num(w.cp.perMonth, (n) => set((x) => ({ ...x, cp: { ...x.cp, perMonth: n } })))}</label>
          <label>RTT acquis par mois {num(w.rtt.perMonth, (n) => set((x) => ({ ...x, rtt: { ...x.rtt, perMonth: n } })))}</label>
          <label>RTT déjà pris cette année {num(w.rtt.taken, (n) => set((x) => ({ ...x, rtt: { ...x.rtt, taken: n } })))} au <input type="date" value={w.rtt.baseDate} onChange={(e) => e.target.value && set((x) => ({ ...x, rtt: { ...x.rtt, baseDate: e.target.value } }))} /></label>
          <small className="muted">Les jours marqués Congé / RTT après ces dates sont décomptés automatiquement ; congés s'ajoutent le 1er de chaque mois (mois écoulé), RTT au début de chaque mois et repartent de zéro en janvier.</small>
        </div>
      )}
    </div>
  )
}

function Meetings() {
  const [w, set] = useWork()
  const [title, setTitle] = useState('')
  const [weekday, setWeekday] = useState(1)
  const [nth, setNth] = useState('')
  const [start, setStart] = useState('10:00')
  const [end, setEnd] = useState('11:00')
  const add = () => {
    if (!title.trim()) return
    const m: WorkMeeting = { id: uid(), title: title.trim(), weekday, start, end: end || undefined, ...(nth ? { nth: +nth } : {}) }
    set((x) => ({ ...x, meetings: [...x.meetings, m] }))
    setTitle('')
  }
  return (
    <>
      <h2 className="day">Réunions récurrentes</h2>
      {w.meetings.length > 0 && (
        <ul className="tasks">
          {w.meetings.map((m) => (
            <li key={m.id}>
              <span className="grow">👥 {m.title}<small className="muted" style={{ display: 'block' }}>{ruleLabel(m)} · {m.start}{m.end ? `–${m.end}` : ''}
                {Object.keys(m.exceptions ?? {}).length > 0 && <> · {Object.keys(m.exceptions!).length} exception(s) <button className="link" onClick={() => set((x) => ({ ...x, meetings: x.meetings.map((y) => (y.id === m.id ? { ...y, exceptions: {} } : y)) }))}>tout rétablir</button></>}</small></span>
              <button className="link danger" aria-label={`Supprimer ${m.title}`} onClick={() => set((x) => ({ ...x, meetings: x.meetings.filter((y) => y.id !== m.id) }), 'Réunion supprimée')}><Icon name="close" size={18} /></button>
            </li>
          ))}
        </ul>
      )}
      <form className="stack" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Point d'équipe" />
        <div className="row">
          <select value={nth} onChange={(e) => setNth(e.target.value)}>{Object.entries(NTH).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select className="grow" value={weekday} onChange={(e) => setWeekday(+e.target.value)}>{[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}</select>
        </div>
        <div className="row">
          <input type="time" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /> → <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          <button className="grow">Ajouter</button>
        </div>
      </form>
    </>
  )
}


export default function Travail() {
  const { tasks: all, toggle, remove: del } = useTasks()
  const [date, setDate] = useState(today())
  const [editing, setEditing] = useState<WorkTask | null>(null)
  const remove = (id: string) => { del(id); if (id === editing?.id) setEditing(null) }
  const edit = (t: WorkTask) => { setDate(t.date); setEditing(t) }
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
      <TaskForm key={editing?.id ?? 'new'} date={date} setDate={setDate} editing={editing ?? undefined} onDone={() => setEditing(null)} />
      {list.length ? (
        <ul className="tasks">
          {list.map((t) => (
            <li key={t.id}>
              <Check done={t.done} toggle={() => toggle(t.id)} />
              <span className="grow" onClick={() => edit(t)}>
                {t.start && <small className="muted">{t.start}{t.end ? `–${t.end}` : ''}{duree(t.start, t.end) ? ` · ${duree(t.start, t.end)}` : ''} </small>}
                {t.text}
                {t.note && <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{t.note}</small>}
              </span>
              <button className="link" aria-label="Modifier" onClick={() => edit(t)}><Icon name="pencil" size={18} /></button>
              <button className="link danger" aria-label="Supprimer" onClick={() => remove(t.id)}><Icon name="close" size={18} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Aucune tâche ce jour‑là.</Empty>
      )}
      <h2 className="day">Poser des congés</h2>
      <LeaveRange />
      <Bridges />
      <h2 className="day">Compteurs</h2>
      <Counters />
      <Meetings />
    </>
  )
}
