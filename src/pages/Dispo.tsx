import { useEffect, useRef, useState } from 'react'
import { useDispoFun } from './useDispoFun'
import { addDays, dayKey, keyToDate, mondayOf } from '../dates'
import { blockHours, dayBlocks, daySegments, hourLabel, workLikeSpan, openBlocks, SHARE_DAYS, slotState, vipBlocks } from '../share'
import { backend, type VisitorRequest } from '../shareClient'
import { useRemote } from '../useRemote'
import { visitorMemory } from '../visitorMemory'
import { Hunt } from './dispo/Hunt'
import { Lights } from './dispo/Lights'
import { Pass } from './dispo/Pass'
import { headline, Stage } from './dispo/Stage'
import { Var } from './dispo/Var'
import { habit, liveMatch, nb } from '../fun'
import { badge, dateEgg, greeting, raceNote, type FollowedEvent, type Mood } from '../fun'
import { ACTIVITIES, activityMotif, DEFAULT_NICK, pick, STATUS_FUN, tease, VIP_GREET, VIP_STATUS } from '../fun'

// Page publique ouverte par le lien partagé : occupé / peut-être / libre, et demande de rendez-vous.
// Aucune donnée de Paddock ici : seulement les créneaux publiés (sans texte).

const memory = visitorMemory()
const away = memory.daysAway() // une fois par ouverture de la page
const fmtDow = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

const LEGEND: Record<string, string> = { free: 'libre', maybe: 'peut-être', busy: 'occupé', pending: 'déjà demandé' }
const LEGEND_GP: Record<string, string> = { free: 'piste libre', maybe: 'drapeau jaune', busy: 'au stand', pending: 'en qualif' }
const LEGEND_VIP: Record<string, string> = { free: 'pour toi', maybe: 'peut-être', busy: 'forcer 👑', pending: 'déjà demandé' }

export default function Dispo({ id }: { id: string }) {
  const formRef = useRef<HTMLFormElement>(null)
  const { value, error, load } = useRemote(async () => {
    const [s, asked] = await Promise.all([backend.get(id), backend.mine(id, memory.token()).catch(() => undefined)]) // demandes illisibles : les créneaux s'affichent quand même
    return s && { ...s, asked }
  })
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
  const nick = value?.nickname ?? DEFAULT_NICK
  const [other, setOther] = useState(false)
  const [sports, setSports] = useState<FollowedEvent[]>([])
  const [answer, setAnswer] = useState<string>()
  const [accepted, setAccepted] = useState(memory.acceptedCount)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/sports.json`).then((r) => r.json()).then((d: { events: FollowedEvent[] }) => setSports(d.events)).catch(() => {})
  }, [])
  const [visits] = useState(memory.visit)
  const fun = useDispoFun({ name, message, motif, when: date && `${fmtDay.format(keyToDate(date))}, ${start.replace(':', ' h ').replace(' h 00', ' h')}`, nick, date, start, end, away, memory, setMessage })
  const { gp, party, flash, vip, lines } = fun
  const [t] = useState(() => ({ seed: Math.random() }))
  const line = <T,>(l: readonly T[]) => l[Math.floor(t.seed * l.length)]
  useEffect(() => {
    if (!value?.asked) return
    setMine(value.asked)
    const { accepted: n0, fresh } = memory.absorb(value.asked)
    setAccepted(n0)
    if (fresh.some((r) => r.status === 'accepted')) { party('🎊'); flash('party'); setAnswer(`${nick} a dit oui 🎉 Tu peux te préparer.`) }
    else if (fresh.length) setAnswer(`${nick} a dit flemme, mais avec amour 💔`)
  }, [value])
  useEffect(() => { document.title = `L’agenda de ${nick}` }, [nick])
  if (value === null || (error && !value)) return (
    <main className="dispo-wait">
      <Lights out />
      <h1>{value === null ? 'Drapeau à damier' : 'Problème au stand'}</h1>
      <p className="muted">{value === null ? line(lines.dead) : `⚠️ ${error}`}</p>
      {value !== null && <button className="primary" onClick={() => void load()}>Réessayer</button>}
    </main>
  )
  if (!value) return <main className="dispo-wait"><Lights /><p role="status">{line(lines.loading)}</p></main>

  const { slots, note, updatedAt: updated, duel } = value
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
  /** Créneau pris : personne ne peut l'envoyer, sauf un VIP */
  const blocked = state === 'busy' && !vip
  const weekOf = (d: Date) => dayKey(mondayOf(d))
  const sameWeek = s ? mine.filter((r) => (r.status === 'pending' || r.status === 'accepted') && weekOf(new Date(r.start_at)) === weekOf(s)).length : 0
  const joke = date ? tease({ name, message, start: valid ? s! : undefined, sameWeek }) : null
  const legend = gp ? LEGEND_GP : vip ? LEGEND_VIP : LEGEND
  const egg = date ? dateEgg(date, name, nick) : null
  const lastReq = [...mine].sort((x, y) => x.start_at.localeCompare(y.start_at)).at(-1)?.start_at
  const habitNote = date && valid ? habit(lastReq, s!) : null
  const tip = egg ?? fun.wordMsg ?? fun.long ?? habitNote ?? joke
  const topEgg = liveMatch(sports, new Date(), nick) ?? fun.hello
  const race = date ? raceNote(sports, date, nick) : null
  const weekFree = days.slice(0, 7).every((k) => !daySegments(slots, k).length)
  const selHours = blockHours(openBlocks(slots, date ?? today))
  const dayMood: Mood = date ? (selHours === 0 ? 'busy' : selHours >= 12 ? 'free' : 'idle') : weekFree ? 'free' : 'idle'
  const baseMood: Mood = state === 'busy' ? 'busy' : state === 'pending' ? 'pending' : dayMood
  const myBadge = badge(accepted)
  const todayRace = raceNote(sports, today, nick)

  const send = async () => {
    if (sending || !valid || blocked || !name.trim()) return
    setSending(true) // un double appui n'envoie pas deux demandes
    try {
      memory.setName(name.trim())
      const r = { motif: motif.trim(), message: message.trim(), start: s!.toISOString(), end: e!.toISOString() }
      if (editing) await backend.edit(id, memory.token(), editing, r)
      else await backend.request(id, memory.token(), { name: name.trim(), ...r })
      setSent(editing ? `✏️ Demande modifiée : ${nick} va la (re)voir.` : pick(lines.sent(nick)))
      setDate(undefined); setMotif(''); setMessage(''); setOther(false); setEditing(undefined); party('🎉'); flash('sent'); fun.sent()
      void load()
    } catch (err) {
      setSent(`⚠️ ${(err as Error).message}`)
    } finally {
      setSending(false)
    }
  }

  const formNode = (
        <form ref={formRef} className="card stack dispo-form" onSubmit={(ev) => (ev.preventDefault(), void send())}>
          <h2>{editing ? '✏️ Modifier ta demande' : line(lines.form(nick))}<small>{fmtDay.format(keyToDate(date ?? today))}</small></h2>
          {editing && <small className="muted">Change le jour (bandeau du haut), les heures ou le motif. {mine.find((r) => r.id === editing)?.status === 'accepted' ? `Elle était acceptée : ${nick} devra la revalider.` : ''} <button type="button" className="link" onClick={() => { setEditing(undefined); setDate(undefined); setMotif(''); setMessage(''); setOther(false) }}>Annuler</button></small>}
          <div className="times">
            <input type="time" step={60} aria-label="Début" value={start} onChange={(ev) => setStart(ev.target.value)} />
            <span aria-hidden="true">→</span>
            <input type="time" step={60} aria-label="Fin" value={end} onChange={(ev) => setEnd(ev.target.value)} />
          </div>
          {state === 'busy' && (vip ? <p className="dispo-maybe">{line(lines.busy)}</p> : <small className="danger">{line(lines.busy)}</small>)}
          {state === 'pending' && <small className="muted">{line(lines.pending)}</small>}
          {state === 'maybe' && <p className="dispo-maybe">{line(lines.maybe)}</p>}
          {!valid && <small className="muted">{lines.invalid[0]}</small>}
          <label>C’est qui ? <input required maxLength={60} autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Ton prénom, ton blaze…" /></label>
          <span className="ask">On fait quoi ? <small className="muted">(facultatif)</small></span>
          <div className="acts">
            {ACTIVITIES.map((a) => {
              const m = activityMotif(a), on = !other && motif === m
              return <button type="button" key={a.label} className={`act${on ? ' on' : ''}`} aria-pressed={on} onClick={() => { fun.tryOut(a.label); setOther(false); setMotif(motif === m ? '' : m) }}><span aria-hidden="true">{a.emoji}</span>{a.label}</button>
            })}
            <button type="button" className={`act${other ? ' on' : ''}`} aria-pressed={other} onClick={() => { setOther(!other); setMotif('') }}><span aria-hidden="true">✏️</span>Autre</button>
          </div>
          {other && <input maxLength={80} enterKeyHint="next" autoCapitalize="sentences" value={motif} onChange={(ev) => setMotif(ev.target.value)} placeholder="Dis-moi tout" autoFocus />}
          <textarea maxLength={500} value={message} onChange={(ev) => setMessage(ev.target.value)} placeholder="Un petit mot ? (facultatif)" />
          {race && <small className="muted">{race}</small>}
          {fun.pit || (tip && <small className="tease">{tip}</small>)}
          <button className="go" disabled={sending || !valid || blocked || !name.trim()}>{fun.trick === 'quake' ? 'Demande refusée ❌' : fun.om ? 'Mais non, je rigole. Envoyer 😌' : editing ? '✏️ Enregistrer la modification' : line(lines.send)}</button>
        </form>
  )
  return (
    <>
    <main className={`dispo${gp ? ' gp' : ''}${fun.trick ? ` ${fun.trick}` : ''}${vip ? ' vip' : ''}${fun.lean === undefined ? '' : ' lean'}`} style={{ '--lean': fun.lean ?? 0, '--mid': fun.mid && `${fun.mid}px` } as React.CSSProperties} {...fun.pageTouch}>
      <Pass {...fun.pass}>
          {vip && <Stage {...fun.crowd} />}
          {vip && <button type="button" className="crowd" aria-label="Faire chanter le public" onClick={(ev) => { ev.stopPropagation(); fun.chant() }} />}
          {fun.mascot(baseMood)}
          {vip ? <h1><span className="headline" style={headline(vip)}>{vip}</span><small>en tête d’affiche chez {nick}</small></h1>
            : <h1>{gp ? `🏁 Grille de départ de ${nick}` : line(lines.title(nick))}</h1>}
          <p className="greet"><span>{vip ? line(VIP_GREET) : greeting(new Date(), nick, name.trim(), accepted)}</span>{myBadge && <span className="badge">{myBadge}</span>}{visits >= 100 && <span className="badge">💯 Fan n°1</span>}{fun.complete && <span className="badge">🕵️ Grand commissaire</span>}</p>
          {note && <p className="dispo-quote">« {nb(note)} »</p>}
      </Pass>
      {vip && <p className="wristband" aria-hidden="true"><span>{'VIP · Accès total · '.repeat(6)}</span></p>}
      {answer && <p className="card answer">{answer}</p>}
      {topEgg && <p className="card">{topEgg}</p>}
      {todayRace && sel !== today && <p className="dispo-info">Aujourd’hui · {todayRace}</p>}
      <div className="dispo-strip" onScroll={fun.strip}>
        {days.map((k) => {
          const d = keyToDate(k)
          const n = blockHours(openBlocks(slots, k))
          return (
            <button key={k} className={k === sel ? 'on' : ''} aria-pressed={k === sel} aria-label={`${fmtDay.format(d)}, ${n ? `${Math.round(n)} h libres` : 'complet'}`} onClick={() => choose(k)}>
              <small>{k === today ? 'auj.' : fmtDow.format(d)}</small><b>{d.getDate()}</b>
              <span className="fuel"><i style={{ width: `${(n / 24) * 100}%` }} /></span>
              {(raceNote(sports, k, nick) || dateEgg(k, '', nick)?.startsWith('🎂')) && <em>{dateEgg(k, '', nick)?.startsWith('🎂') ? '🎂' : '🏁'}</em>}
            </button>
          )
        })}
      </div>
      <h2 className="dispo-dayname">{fmtDay.format(keyToDate(sel))}</h2>
      {raceNote(sports, sel, nick) && <p className="dispo-info">{raceNote(sports, sel, nick)}</p>}
      {(() => {
        const blocks = vip ? vipBlocks(slots, sel) : dayBlocks(slots, sel)
        return blocks.some((x) => !('taken' in x)) ? (
          <>
            {vip && blocks.every((x) => x.k === 'busy') && <p className="dispo-info">{line(lines.fullDay(nick))}</p>}
            <div className="dispo-pills">{blocks.map((x) => 'taken' in x ? (
              <button key={x.h} className="busy" aria-disabled="true" aria-label={`${x.title} ${legend.busy}`} onClick={() => fun.insist(`${sel}${x.h}`)}><b>{x.title}</b><small>{legend.busy}</small></button>
            ) : (
              <button key={x.h} className={`${x.k}${date === sel && start === x.start ? ' on' : ''}`} onClick={() => { fun.hesitate(`${sel}${x.start}`); if (x.k === 'busy') fun.insist(`${sel}${x.h}`); choose(sel, x.start, x.end) }}>
                <b>{x.title}</b><span>{x.label}</span><small>{legend[x.k]}</small>
              </button>
            ))}</div>
            {(() => { const w = workLikeSpan(slots, sel); return w && <p className="dispo-work">{line(lines.atWork(nick, hourLabel(w[0]), hourLabel(w[1])))}</p> })()}
          </>
        ) : <p className="dispo-empty">😴 {vip ? 'Trop tard pour aujourd’hui. Même le videur est rentré.' : line(lines.fullDay(nick))}</p>
      })()}
      <p className="dispo-info">{line(lines.intro)}{updated && ` Mis à jour le ${new Date(updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`}</p>
      {date && formNode}
      {sent && <p className="sent" role="status">{sent}</p>}

      {mine.length > 0 && (
        <>
          <h2 className="day">{line(lines.mine)}</h2>
          <ul className="tickets">
            {mine.map((r) => {
              const a = new Date(r.start_at), b = new Date(r.end_at)
              const open = (r.status === 'pending' || r.status === 'accepted') && a > new Date()
              return (
                <li key={r.id} className="ticket" onClick={(ev) => { if ((ev.target as Element).closest('button')) return; if (r.status === 'accepted') fun.stamp(r.id); else if (r.status === 'refused') fun.appeal(r.id) }}>
                  <span className="ticket-day">{fmtDow.format(a)}<b>{a.getDate()}</b>{a.toLocaleDateString('fr-FR', { month: 'short' })}</span>
                  <div className="ticket-in">
                    <strong>{r.motif || 'Rendez-vous'}</strong>
                    <span className="muted">{hm(a)} → {hm(b)}{r.moved && r.status === 'accepted' && ' · 🕒 horaire modifié'}</span>
                    <span className={`st ${r.status}`}>{(vip ? VIP_STATUS : STATUS_FUN)[r.status]}</span>
                    {open && <div className="ticket-acts">
                      <button className="link" onClick={() => {
                        setEditing(r.id); if (!name.trim()) setName(r.name); setMotif(r.motif); setMessage(r.message ?? ''); setOther(!!r.motif && !ACTIVITIES.some((x) => activityMotif(x) === r.motif))
                        choose(dayKey(a), hm(a), b.getDate() !== a.getDate() ? '23:59' : hm(b))
                      }}>Modifier</button>
                      {r.status === 'pending' && <button className="link danger" onClick={async () => { try { await backend.withdraw(id, memory.token(), r.id); void load() } catch (err) { setSent(`⚠️ ${(err as Error).message}`) } }}>Retirer</button>}
                    </div>}
                  </div>
                  {fun.review?.id === r.id && <Var done={fun.review.done} />}
                  {fun.reviewed.has(r.id) && <span className="stamp" aria-hidden="true">Flemme<br />confirmée</span>}
                  {fun.stamped.has(r.id) && <span className="stamp" aria-hidden="true">Vu par les<br />commissaires</span>}
                </li>
              )
            })}
          </ul>
        </>
      )}
      {duel && <a className="card duel-link" href={`#/defi/${id}`}><span aria-hidden="true">⚔️</span><span className="grow"><b>Bats {nick} aux pronos</b><small className="muted block">Les matchs du PSG, et un classement</small></span></a>}
      <Hunt found={fun.found} />
    </main>
    {fun.overlay}
    </>
  )
}
