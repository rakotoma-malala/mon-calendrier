import { useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { addDays, dayKey, dayLabel, keyToDate, today } from '../dates'
import type { WorkTask } from '../types'
import { useTasks } from '../tasks'
import { planLeave, dayAvailability, isWorkday, leaveBalances, meetingOn, statusOf, type DayStatus, type WorkMeeting, type WorkSettings } from '../work'

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const NTH: Record<string, string> = { '': 'Chaque', '1': '1er', '2': '2e', '3': '3e', '4': '4e', '-1': 'Dernier' }
const ruleLabel = (m: WorkMeeting) => m.nth ? `${NTH[String(m.nth)]} ${WEEKDAYS[m.weekday]} du mois` : `Chaque ${WEEKDAYS[m.weekday]}`
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })

function useWork() {
  const { data, update } = useStore()
  const w = data.work
  const set = (fn: (w: WorkSettings) => WorkSettings) => update((d) => ({ ...d, work: fn(d.work) }))
  return [w, set] as const
}

function DayStatusPicker({ date }: { date: string }) {
  const [w, set] = useWork()
  if (!isWorkday(date)) return <p className="muted">{dayAvailability(w, date)}</p>
  const cur = statusOf(w, date)!
  const choose = (s: DayStatus) => set((x) => {
    const days = { ...x.days }
    if (s === 'bureau') delete days[date]
    else days[date] = s
    return { ...x, days }
  })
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

export function LeaveRange({ date, onDone }: { date?: string; onDone?: () => void }) {
  const [w, set] = useWork()
  const [from, setFrom] = useState(date ?? today())
  const [to, setTo] = useState(date ?? today())
  const plan = from && to && to >= from ? planLeave(w, from, to) : {}
  const n = Object.values(plan)
  const rtt = n.filter((x) => x === 'rtt').length
  const cp = n.length - rtt
  const poser = () => { set((x) => ({ ...x, days: { ...x.days, ...plan } })); onDone?.() }
  const annuler = () => { set((x) => {
    const days = { ...x.days }
    for (const k of Object.keys(plan)) delete days[k]
    return { ...x, days }
  }); onDone?.() }
  return (
    <div className="card stack">
      <div className="stack">
        <label className="grow">Du <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), to < e.target.value && setTo(e.target.value))} /></label>
        <label className="grow">Au <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <small className="muted">
        {n.length ? `${n.length} jour${n.length > 1 ? 's' : ''} ouvré${n.length > 1 ? 's' : ''} : ${[rtt && `${rtt} RTT`, cp && `${cp} congé${cp > 1 ? 's' : ''}`].filter(Boolean).join(' + ')}` : 'Aucun jour ouvré sur cette plage'}
      </small>
      <div className="row">
        <button className="grow" disabled={!n.length} onClick={poser}>🌴 Poser</button>
        <button className="link" disabled={!n.length} onClick={annuler}>Remettre au travail</button>
      </div>
    </div>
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
        <button className="link" onClick={() => setOpen(!open)}>⚙️</button>
      </div>
      {open && (
        <div className="stack">
          <label>Journée <input type="time" value={w.start} onChange={(e) => set((x) => ({ ...x, start: e.target.value }))} /> → <input type="time" value={w.end} onChange={(e) => set((x) => ({ ...x, end: e.target.value }))} /></label>
          <label>Solde congés {num(w.cp.base, (n) => set((x) => ({ ...x, cp: { ...x.cp, base: n } })))} au <input type="date" value={w.cp.baseDate} onChange={(e) => set((x) => ({ ...x, cp: { ...x.cp, baseDate: e.target.value } }))} /></label>
          <label>Acquis par mois {num(w.cp.perMonth, (n) => set((x) => ({ ...x, cp: { ...x.cp, perMonth: n } })))}</label>
          <label>RTT acquis par mois {num(w.rtt.perMonth, (n) => set((x) => ({ ...x, rtt: { ...x.rtt, perMonth: n } })))}</label>
          <label>RTT déjà pris cette année {num(w.rtt.taken, (n) => set((x) => ({ ...x, rtt: { ...x.rtt, taken: n } })))} au <input type="date" value={w.rtt.baseDate} onChange={(e) => set((x) => ({ ...x, rtt: { ...x.rtt, baseDate: e.target.value } }))} /></label>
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
              <span className="grow">👥 {m.title}<small className="muted" style={{ display: 'block' }}>{ruleLabel(m)} · {m.start}{m.end ? `–${m.end}` : ''}</small></span>
              <button className="link danger" onClick={() => set((x) => ({ ...x, meetings: x.meetings.filter((y) => y.id !== m.id) }))}>✕</button>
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
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} /> → <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          <button className="grow">Ajouter</button>
        </div>
      </form>
    </>
  )
}

const duree = (a?: string, b?: string) => {
  if (!a || !b) return ''
  const m = (+b.slice(0, 2) * 60 + +b.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3))
  if (m <= 0) return ''
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`
}

/** Formulaire d'ajout / modification d'une tâche (utilisé aussi par le calendrier) */
export function TaskForm({ date, setDate, editing, onDone, compact, pickDate }: { pickDate?: boolean; date: string; setDate: (d: string) => void; editing?: WorkTask; onDone?: () => void; compact?: boolean }) {
  const [text, setText] = useState(editing?.text ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [start, setStart] = useState(editing?.start ?? '')
  const [end, setEnd] = useState(editing?.end ?? '')
  const [open, setOpen] = useState(!!editing)
  const editId = editing?.id
  const isFuture = date > today()

  const reset = () => { setText(''); setNote(''); setStart(''); setEnd(''); setOpen(false); onDone?.() }
  const save = () => {
    if (!text.trim()) return
    const fields = { date, text: text.trim(), note: note.trim() || undefined, start: start || undefined, end: end || undefined }
    if (editId) tasks.edit(editId, fields)
    else tasks.add(fields, today())
    reset()
  }
  const tasks = useTasks()
  const done = (editId && tasks.byId(editId)?.done) ?? false
  const toggleDone = () => editId && tasks.toggle(editId)
  const remove = () => { if (editId) tasks.remove(editId); reset() }

  return (
    <form className="stack" onSubmit={(e) => (e.preventDefault(), save())}>
      {editId && compact && (
        <button type="button" onClick={toggleDone}>{done ? '✅ Faite — toucher pour décocher' : '⬜ À faire — toucher pour cocher'}</button>
      )}
      <div className="row">
        <input className="grow" value={text} onFocus={() => setOpen(true)} onChange={(e) => setText(e.target.value)} placeholder={isFuture ? 'Tâche prévue' : "Ce que j'ai fait"} />
        <button>{editId ? 'OK' : 'Ajouter'}</button>
      </div>
      {open && (
        <>
          <div className="row">
            <label className="grow">Début <input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="grow">Fin <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
            {duree(start, end) && <span className="muted">{duree(start, end)}</span>}
          </div>
          {(editId || pickDate) && <label>Date <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>}
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Description (facultatif)" />
          <div className="row">
            <button type="button" className="link" onClick={reset}>Annuler</button>
            {editId && compact && <button type="button" className="link danger" onClick={remove}>Supprimer</button>}
          </div>
        </>
      )}
    </form>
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
        <button onClick={() => go(-1)}>‹</button>
        <strong className="grow center">{dayLabel(keyToDate(date))}</strong>
        <button onClick={() => go(1)}>›</button>
      </div>
      <DayStatusPicker date={date} />
      <TaskForm key={editing?.id ?? 'new'} date={date} setDate={setDate} editing={editing ?? undefined} onDone={() => setEditing(null)} />
      {list.length ? (
        <ul className="tasks">
          {list.map((t) => (
            <li key={t.id}>
              <button className="link" onClick={() => toggle(t.id)}>{t.done ? '✅' : '⬜'}</button>
              <span className="grow" onClick={() => edit(t)}>
                {t.start && <small className="muted">{t.start}{t.end ? `–${t.end}` : ''}{duree(t.start, t.end) ? ` · ${duree(t.start, t.end)}` : ''} </small>}
                {t.text}
                {t.note && <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{t.note}</small>}
              </span>
              <button className="link" onClick={() => edit(t)}>✏️</button>
              <button className="link danger" onClick={() => remove(t.id)}>✕</button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Aucune tâche ce jour‑là.</Empty>
      )}
      <h2 className="day">Poser des congés</h2>
      <LeaveRange />
      <h2 className="day">Compteurs</h2>
      <Counters />
      <Meetings />
    </>
  )
}
