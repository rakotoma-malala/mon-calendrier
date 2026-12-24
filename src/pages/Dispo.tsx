import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispoFun } from './useDispoFun'
import { addDays, dayKey, keyToDate, mondayOf } from '../dates'
import { blockHours, dayBlocks, daySegments, hourLabel, workLikeSpan, openBlocks, SHARE_DAYS, slotState, type Slot } from '../share'
import { backend, type VisitorRequest } from '../shareClient'
import { visitorMemory } from '../visitorMemory'
import { habit, liveMatch, timeEgg } from '../fun'
import { badge, dateEgg, greeting, raceNote, type FollowedEvent, type Mood } from '../fun'
import { ACTIVITIES, activityMotif, DEFAULT_NICK, LINES, pick, STATUS_FUN, tease } from '../fun'

// Page publique ouverte par le lien partagé : occupé / peut-être / libre, et demande de rendez-vous.
// Aucune donnée de Paddock ici : seulement les créneaux publiés (sans texte).

const memory = visitorMemory()
const fmtDow = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

const LEGEND = { free: 'libre', maybe: 'peut-être', busy: 'occupé', pending: 'déjà demandé' }
const LEGEND_GP = { free: 'piste libre', maybe: 'drapeau jaune', busy: 'au stand', pending: 'en qualif' }

export default function Dispo({ id }: { id: string }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [updated, setUpdated] = useState<string>()
  const [error, setError] = useState<string>()
  const [mine, setMine] = useState<VisitorRequest[]>([])
  const [date, setDate] = useState<string>()
  const [start, setStart] = useState('12:00')
  const [end, setEnd] = useState('13:00')
  const [name, setName] = useState(memory.name)
  const [motif, setMotif] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState<string>()
  const [sending, setSending] = useState(false)
  /** Demande en cours de modification (id), sinon nouvelle demande */
  const [editing, setEditing] = useState<string>()
  const [nick, setNick] = useState(DEFAULT_NICK)
  const [other, setOther] = useState(false)
  const [note, setNote] = useState<string>()
  const [sports, setSports] = useState<FollowedEvent[]>([])
  const [answer, setAnswer] = useState<string>()
  const [accepted, setAccepted] = useState(memory.acceptedCount)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/sports.json`).then((r) => r.json()).then((d: { events: FollowedEvent[] }) => setSports(d.events)).catch(() => {})
  }, [])
  const [visits] = useState(memory.visit)
  const fun = useDispoFun({ name, message, nick })
  const { gp, party, flash } = fun
  const [t] = useState(() => ({ seed: Math.random() }))
  const line = <T,>(l: readonly T[]) => l[Math.floor(t.seed * l.length)]
  const load = useCallback(async () => {
    try {
      const s = await backend.get(id)
      if (!s) { setError('gone'); return }
      setSlots(s.slots)
      setError(undefined)
      if (s.nickname) setNick(s.nickname)
      setUpdated(s.updatedAt)
      setNote(s.note)
      const list = await backend.mine(id, memory.token())
      setMine(list)
      const { accepted: n0, fresh } = memory.absorb(list)
      setAccepted(n0)
      const n = s.nickname ?? DEFAULT_NICK
      if (fresh.some((r) => r.status === 'accepted')) { party('🎊'); flash('party'); setAnswer(`${n} a dit oui 🎉 Tu peux te préparer.`) }
      else if (fresh.length) setAnswer(`${n} a dit flemme, mais avec amour 💔`)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [id])
  useEffect(() => {
    void load()
    // Page gardée ouverte : les créneaux et les réponses se remettent à jour au retour dessus
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  if (error === 'gone' || (error && !slots)) return <main><h1>Oups</h1><p className="empty">{error === 'gone' ? line(LINES.dead) : `⚠️ ${error}`}</p>{error !== 'gone' && <button onClick={() => void load()}>Réessayer</button>}</main>
  if (!slots) return <main><h1>{DEFAULT_NICK}</h1><p className="muted">{line(LINES.loading)}</p></main>

  const today = dayKey(new Date())
  // Bandeau : aujourd'hui → fin de la période partagée
  const days = Array.from({ length: SHARE_DAYS + 1 }, (_, i) => dayKey(addDays(new Date(), i)))
  const sel = date ?? today
  const choose = (k: string, st?: string, en?: string) => {
    setDate(k); setSent(undefined); if (st) setStart(st); if (en) setEnd(en)
    // Un créneau choisi : on amène le formulaire sous le doigt (sans animation si « réduire les animations »)
    if (st) requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  }
  const s = date ? new Date(`${date}T${start}`) : null
  const e = date ? new Date(`${date}T${end}`) : null
  const valid = s && e && e > s && s > new Date()
  const state = valid ? slotState(slots, s!, e!) : null
  const weekOf = (d: Date) => dayKey(mondayOf(d))
  const sameWeek = s ? mine.filter((r) => (r.status === 'pending' || r.status === 'accepted') && weekOf(new Date(r.start_at)) === weekOf(s)).length : 0
  const joke = date ? tease({ name, message, start: valid ? s! : undefined, sameWeek }) : null
  const legend = gp ? LEGEND_GP : LEGEND
  const egg = date ? dateEgg(date, name, nick) : null
  const lastReq = [...mine].sort((x, y) => x.start_at.localeCompare(y.start_at)).at(-1)?.start_at
  const habitNote = date && valid ? habit(lastReq, s!) : null
  const topEgg = liveMatch(sports, new Date(), nick) ?? timeEgg(new Date())
  const race = date ? raceNote(sports, date, nick) : null
  const weekFree = days.slice(0, 7).every((k) => !daySegments(slots, k).length)
  const selHours = blockHours(openBlocks(slots, date ?? today))
  const dayMood: Mood = date ? (selHours === 0 ? 'busy' : selHours >= 12 ? 'free' : 'idle') : weekFree ? 'free' : 'idle'
  const baseMood: Mood = state === 'busy' ? 'busy' : state === 'pending' ? 'pending' : dayMood
  const myBadge = badge(accepted)
  const todayRace = raceNote(sports, today, nick)

  const send = async () => {
    if (sending || !valid || state === 'busy' || !name.trim()) return
    setSending(true) // un double appui n'envoie pas deux demandes
    try {
      memory.setName(name.trim())
      const r = { motif: motif.trim(), message: message.trim(), start: s!.toISOString(), end: e!.toISOString() }
      if (editing) await backend.edit(id, memory.token(), editing, r)
      else await backend.request(id, memory.token(), { name: name.trim(), ...r })
      setSent(editing ? `✏️ Demande modifiée : ${nick} va la (re)voir.` : pick(LINES.sent(nick)))
      setDate(undefined); setMotif(''); setMessage(''); setOther(false); setEditing(undefined); party('🎉'); flash('sent')
      void load()
    } catch (err) {
      setSent(`⚠️ ${(err as Error).message}`)
    } finally {
      setSending(false)
    }
  }

  const formNode = (
        <form ref={formRef} className="card stack dispo-form" onSubmit={(ev) => (ev.preventDefault(), void send())}>
          <strong>{editing ? '✏️ Modifier ta demande' : line(LINES.form(nick))} · {fmtDay.format(keyToDate(date ?? today))}</strong>
          {editing && <small className="muted">Change le jour (bandeau du haut), les heures ou le motif. {mine.find((r) => r.id === editing)?.status === 'accepted' ? `Elle était acceptée : ${nick} devra la revalider.` : ''} <button type="button" className="link" onClick={() => { setEditing(undefined); setDate(undefined); setMotif(''); setMessage(''); setOther(false) }}>Annuler</button></small>}
          <div className="row">
            <label className="grow">De <input type="time" step={60} aria-label="Début" value={start} onChange={(ev) => setStart(ev.target.value)} /></label>
            <label className="grow">à <input type="time" step={60} aria-label="Fin" value={end} onChange={(ev) => setEnd(ev.target.value)} /></label>
          </div>
          {state === 'busy' && <small className="danger">{line(LINES.busy)}</small>}
          {state === 'pending' && <small className="muted">{line(LINES.pending)}</small>}
          {state === 'maybe' && <p className="dispo-maybe">{line(LINES.maybe)}</p>}
          {!valid && <small className="muted">{LINES.invalid[0]}</small>}
          <label>C'est qui ? <input required maxLength={60} autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Ton prénom, ton blaze…" /></label>
          <span>On fait quoi ? <small className="muted">(facultatif)</small></span>
          <div className="chips">
            {ACTIVITIES.map((a) => {
              const m = activityMotif(a)
              return <button type="button" key={a.label} className={!other && motif === m ? 'on' : ''} onClick={() => { setOther(false); setMotif(motif === m ? '' : m) }}>{m}</button>
            })}
            <button type="button" className={other ? 'on' : ''} onClick={() => { setOther(!other); setMotif('') }}>✏️ Autre</button>
          </div>
          {other && <input maxLength={80} enterKeyHint="next" autoCapitalize="sentences" value={motif} onChange={(ev) => setMotif(ev.target.value)} placeholder="Dis-moi tout" autoFocus />}
          <textarea maxLength={500} value={message} onChange={(ev) => setMessage(ev.target.value)} placeholder="Un petit mot ? (facultatif)" />
          {race && <small className="muted">{race}</small>}
          {(egg ?? fun.wordMsg ?? habitNote ?? joke) && <small className="tease">{egg ?? fun.wordMsg ?? habitNote ?? joke}</small>}
          <button disabled={sending || !valid || state === 'busy' || !name.trim()}>{editing ? '✏️ Enregistrer la modification' : line(LINES.send)}</button>
        </form>
  )
  return (
    <main className={`dispo${gp ? ' gp' : ''}`} {...fun.pageTouch}>
      {fun.overlay}
      <section className="dispo-hero" onClick={fun.tapHero}>
        {fun.mascot(baseMood)}
        <h1>{gp ? `🏁 Grille de départ de ${nick}` : line(LINES.title(nick))}</h1>
        <p className="greet">{greeting(new Date(), nick, name.trim(), accepted)}{myBadge && <span className="badge">{myBadge}</span>}{visits >= 100 && <span className="badge">💯 Fan n°1</span>}</p>
        {note && <p className="dispo-quote">« {note} »</p>}
      </section>
      {answer && <p className="card">{answer}</p>}
      {topEgg && <p className="card">{topEgg}</p>}
      {fun.toast}
      {todayRace && <p className="muted">Aujourd'hui · {todayRace}</p>}
      <div className="dispo-strip">
        {days.map((k) => {
          const d = keyToDate(k)
          const n = blockHours(openBlocks(slots, k))
          return (
            <button key={k} className={k === sel ? 'on' : ''} onClick={() => choose(k)}>
              <small>{fmtDow.format(d)}</small><b>{d.getDate()}</b>
              <i className={`dispo-dot n${n > 12 ? 3 : n > 5 ? 2 : n ? 1 : 0}`} />
              {(raceNote(sports, k, nick) || dateEgg(k, '', nick)?.startsWith('🎂')) && <em>{dateEgg(k, '', nick)?.startsWith('🎂') ? '🎂' : '🏁'}</em>}
            </button>
          )
        })}
      </div>
      <h2 className="dispo-dayname">{fmtDay.format(keyToDate(sel))}</h2>
      {raceNote(sports, sel, nick) && <p className="muted">{raceNote(sports, sel, nick)}</p>}
      {(() => {
        const blocks = dayBlocks(slots, sel)
        return blocks.some((x) => !('taken' in x)) ? (
          <>
            <div className="dispo-pills">{blocks.map((x) => 'taken' in x ? (
              <button key={x.h} className="busy" disabled aria-label={`${x.title} ${legend.busy}`}>{x.title}<small>{legend.busy}</small></button>
            ) : (
              <button key={x.h} className={`${x.k}${date === sel && start === x.start ? ' on' : ''}`} onClick={() => choose(sel, x.start, x.end)}>
                {x.title}<small>{x.label}</small>
              </button>
            ))}</div>
            {(() => { const w = workLikeSpan(slots, sel); return w && <p className="dispo-work">{line(LINES.atWork(nick, hourLabel(w[0]), hourLabel(w[1])))}</p> })()}
            <p className="legend">{(["free", "maybe", "busy", "pending"] as const).map((k) => <span key={k}><i className={k} />{legend[k]}</span>)}</p>
          </>
        ) : <p className="dispo-empty">😴 {line(LINES.fullDay(nick))}</p>
      })()}
      <p className="muted">{line(LINES.intro)}{updated && ` Mis à jour le ${new Date(updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`}</p>
      {date && formNode}
      {sent && <p>{sent}</p>}

      {mine.length > 0 && (
        <>
          <h2 className="day">{line(LINES.mine)}</h2>
          <ul className="tasks">
            {mine.map((r) => (
              <li key={r.id}>
                <span className="grow">{r.motif || 'Rendez-vous'}<small className="muted" style={{ display: 'block' }}>{new Date(r.start_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} → {hm(new Date(r.end_at))}</small></span>
                {STATUS_FUN[r.status]}{r.moved && r.status === 'accepted' && <small className="muted" style={{ display: 'block' }}>🕒 horaire modifié</small>}
                {(r.status === 'pending' || r.status === 'accepted') && new Date(r.start_at) > new Date() && <button className="link" onClick={() => {
                  const a = new Date(r.start_at), b = new Date(r.end_at)
                  setEditing(r.id); if (!name.trim()) setName(r.name); setMotif(r.motif); setMessage(r.message ?? ''); setOther(!!r.motif && !ACTIVITIES.some((x) => activityMotif(x) === r.motif))
                  choose(dayKey(a), hm(a), b.getDate() !== a.getDate() ? '23:59' : hm(b))
                }}>Modifier</button>}
                {r.status === 'pending' && <button className="link danger" onClick={async () => { try { await backend.withdraw(id, memory.token(), r.id); void load() } catch (err) { setSent(`⚠️ ${(err as Error).message}`) } }}>Retirer</button>}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
