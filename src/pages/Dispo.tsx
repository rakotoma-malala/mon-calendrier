import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useDispoFun } from './useDispoFun'
import { addDays, dayKey, keyToDate, mondayOf } from '../dates'
import { blockHours, dayBar, dayBlocks, daySegments, hourLabel, workLikeSpan, openBlocks, SHARE_DAYS, slotState, twoHours, vipBlocks, type Slot } from '../share'
import { backend, type VisitorRequest } from '../shareClient'
import { useRemote } from '../useRemote'
import { visitorMemory } from '../visitorMemory'
import { Hunt } from './dispo/Hunt'
import { Lights } from './dispo/Lights'
import { Pass } from './dispo/Pass'
import { Sky } from './dispo/Sky'
import { headline, Stage } from './dispo/Stage'
import { Var } from './dispo/Var'
import { habit, liveMatch, nb } from '../fun'
import { badge, dateEgg, greeting, raceNote, type FollowedEvent, type Mood } from '../fun'
import { ACTIVITIES, activityMotif, DEFAULT_NICK, OFFERS, pick, STATUS_FUN, tease, VIP_GREET, VIP_STATUS } from '../fun'

// Page publique ouverte par le lien partagé : occupé / peut-être / libre, et demande de rendez-vous.
// Aucune donnée de Paddock ici : seulement les créneaux publiés (sans texte).
// La page est un grand pass : l'en-tête, puis les nouvelles, les jours et les créneaux ; un créneau choisi, le talon s'ouvre dessous (la demande).

const memory = visitorMemory()
const away = memory.daysAway() // une fois par ouverture de la page
const fmtDow = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const fmtMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

const LEGEND: Record<string, string> = { free: 'libre', maybe: 'peut-être', busy: 'occupé', pending: 'déjà demandé' }
const LEGEND_GP: Record<string, string> = { free: 'piste libre', maybe: 'drapeau jaune', busy: 'au stand', pending: 'en qualif' }
const LEGEND_VIP: Record<string, string> = { free: 'pour toi', maybe: 'peut-être', busy: 'forcer 👑', pending: 'déjà demandé' }

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Une date de mise à jour ne sert que si elle inquiète */
const OLD = 2 * 864e5

export default function Dispo({ id }: { id: string }) {
  const formRef = useRef<HTMLFormElement>(null), newsRef = useRef<HTMLDivElement>(null)
  const { value, error, load } = useRemote(async () => {
    const [s, asked] = await Promise.all([backend.get(id), backend.mine(id, memory.token()).catch(() => undefined)]) // demandes illisibles : les créneaux s'affichent quand même
    return s && { ...s, asked }
  })
  const [mine, setMine] = useState<VisitorRequest[]>([])
  const [date, setDate] = useState<string>()
  const [start, setStart] = useState('12:00')
  const [end, setEnd] = useState('13:00')
  /** Un créneau est choisi : c'est seulement là que la demande s'ouvre */
  const [picked, setPicked] = useState(false)
  const [name, setName] = useState(memory.name)
  const [motif, setMotif] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState<string>()
  const [sending, setSending] = useState(false)
  const [fail, setFail] = useState<string>()
  /** Demande qu'on s'apprête à retirer (id) */
  const [leaving, setLeaving] = useState<string>()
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
  const line = (l: readonly string[]) => nb(l[Math.floor(t.seed * l.length)])
  useEffect(() => {
    if (!value?.asked) return
    setMine(value.asked)
    const { accepted: n0, fresh } = memory.absorb(value.asked)
    setAccepted(n0)
    if (fresh.some((r) => r.status === 'accepted')) { party('🎊'); flash('party'); setAnswer(`${nick} a dit oui 🎉 Tu peux te préparer.`) }
    else if (fresh.length) setAnswer(`${nick} a dit flemme, mais avec amour 💔`)
  }, [value])
  useEffect(() => { document.title = `L’agenda de ${nick}` }, [nick])
  if (!value) return (
    <>
      <Sky scene={{ kind: 'ciel' }} night={!!vip} />
      {value === null || error ? (
        <main className="dispo-wait">
          <Lights out />
          <h1>{value === null ? 'Drapeau à damier' : 'Problème au stand'}</h1>
          <p className="muted">{value === null ? line(lines.dead) : `⚠️ ${error}`}</p>
          {value !== null && <button className="primary" onClick={() => void load()}>Réessayer</button>}
        </main>
      ) : <main className="dispo-wait"><Lights /><p role="status">{line(lines.loading)}</p></main>}
    </>
  )

  const { slots, note, updatedAt: updated, duel } = value
  const today = dayKey(new Date())
  // Bandeau : aujourd'hui → fin de la période partagée
  const days = Array.from({ length: SHARE_DAYS + 1 }, (_, i) => dayKey(addDays(new Date(), i)))
  const sel = date ?? today
  /** `keep` : reprendre l'heure de fin telle quelle (modifier une demande), sinon deux heures */
  const choose = (k: string, st?: string, en?: string, keep = false) => {
    setDate(k); setSent(undefined); setFail(undefined)
    if (!st) { if (!editing) setPicked(false); return } // un autre jour : on choisit d'abord un créneau, sauf pour déplacer une demande
    setStart(st); setEnd(keep ? en! : twoHours(st, en!)); setPicked(true)
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }))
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

  const reset = () => { setPicked(false); setEditing(undefined); setMotif(''); setMessage(''); setOther(false); setFail(undefined) }
  const send = async () => {
    if (sending || !valid || blocked) return
    setFail(undefined)
    if (!name.trim()) { formRef.current?.querySelector<HTMLInputElement>('.name')?.focus(); return }
    setSending(true) // un double appui n'envoie pas deux demandes
    try {
      memory.setName(name.trim())
      const r = { motif: motif.trim(), message: message.trim(), start: s!.toISOString(), end: e!.toISOString() }
      if (editing) await backend.edit(id, memory.token(), editing, r)
      else await backend.request(id, memory.token(), { name: name.trim(), ...r })
      setSent(editing ? `✏️ Demande modifiée : ${nick} va la (re)voir.` : pick(lines.sent(nick)))
      reset(); party('🎉'); flash('sent'); fun.sent()
      await load()
      requestAnimationFrame(() => newsRef.current?.scrollIntoView({ block: 'center' })) // la réponse et le billet, tout en haut du pass
    } catch (err) {
      setFail(`⚠️ ${(err as Error).message}`)
    } finally {
      setSending(false)
    }
  }

  const blocks = vip ? vipBlocks(slots, sel) : dayBlocks(slots, sel), w = workLikeSpan(slots, sel), selRace = raceNote(sports, sel, nick)
  const slot = (x: (typeof blocks)[number]) => 'taken' in x ? (
    <button type="button" key={x.h} className="busy" aria-disabled="true" aria-label={`${x.title} ${legend.busy}`} onClick={(ev) => fun.insist(`${sel}${x.h}`, ev.currentTarget)}><b>{x.title}</b><small>{legend.busy}</small></button>
  ) : (
    <button type="button" key={x.h} className={`${x.k}${picked && date === sel && start === x.start ? ' on' : ''}`} onClick={(ev) => { const take = () => choose(sel, x.start, x.end); fun.hesitate(`${sel}${x.start}`, `${fmtDay.format(keyToDate(sel))}, ${x.title}`, take); if (x.k === 'busy') fun.insist(`${sel}${x.h}`, ev.currentTarget); take() }}>
      <b>{x.title}</b><span>{x.label}</span><small>{legend[x.k]}</small>
    </button>
  )
  const daytime = blocks.filter((x) => x.h >= 8).map(slot), night = blocks.filter((x) => x.h < 8).map(slot)

  const form = (
    <form ref={formRef} className="stack dispo-form" noValidate onSubmit={(ev) => (ev.preventDefault(), void send())}>
      <h2>{editing ? '✏️ Modifier ta demande' : line(lines.form(nick))}<small>{fmtDay.format(keyToDate(sel))}</small></h2>
      {editing && <small className="muted">Change le jour (bandeau du haut), les heures ou le motif. {mine.find((r) => r.id === editing)?.status === 'accepted' ? `Elle était acceptée : ${nick} devra la revalider.` : ''} <button type="button" className="link" onClick={reset}>Annuler</button></small>}
      <div className="times">
        <input type="time" step={60} aria-label="Début" value={start} onChange={(ev) => setStart(ev.target.value)} />
        <span aria-hidden="true">→</span>
        <input type="time" step={60} aria-label="Fin" value={end} onChange={(ev) => setEnd(ev.target.value)} />
      </div>
      {state === 'busy' && (vip ? <p className="dispo-maybe">{line(lines.busy)}</p> : <p className="wrong">{line(lines.busy)}</p>)}
      {state === 'pending' && <p className="dispo-maybe">{line(lines.pending)}</p>}
      {state === 'maybe' && <p className="dispo-maybe">{line(lines.maybe)}</p>}
      {!valid && <p className="wrong">{lines.invalid[0]}</p>}
      <label>C’est qui ? <input className="name" required maxLength={60} autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Ton prénom, ton blaze…" /></label>
      <span className="ask">On fait quoi ? <small className="muted">(facultatif)</small></span>
      <div className="acts">
        {ACTIVITIES.map((a) => {
          const m = activityMotif(a), on = !other && motif === m
          return <button type="button" key={a.label} className={`act${on ? ' on' : ''}`} aria-pressed={on} onClick={() => { fun.tryOut(a.label); setOther(false); setMotif(motif === m ? '' : m) }}><span aria-hidden="true">{a.emoji}</span>{a.label}</button>
        })}
        <button type="button" className={`act${other ? ' on' : ''}`} aria-pressed={other} onClick={() => { setOther(!other); setMotif('') }}><span aria-hidden="true">✏️</span>Autre</button>
      </div>
      {other && <input maxLength={80} enterKeyHint="next" autoCapitalize="sentences" value={motif} onChange={(ev) => setMotif(ev.target.value)} placeholder="Dis-moi tout" autoFocus />}
      <textarea rows={1} maxLength={500} value={message} onChange={(ev) => setMessage(ev.target.value)} placeholder="Un petit mot ? (facultatif)" />
      {race && <small className="muted">{race}</small>}
      {fun.pit || (tip && <small className="tease">{tip}{fun.offer && <button type="button" className="link" onClick={() => fun.open(fun.offer!)}>{OFFERS[fun.offer]}</button>}</small>)}
      {/* L'erreur se lit juste au-dessus du bouton qu'on vient de toucher */}
      {fail && <p className="wrong" role="alert">{fail}</p>}
      <button className="go" disabled={sending || !valid || blocked}>{fun.trick === 'quake' ? 'Demande refusée ❌' : fun.om ? 'Mais non, je rigole. Envoyer 😌' : editing ? '✏️ Enregistrer la modification' : line(lines.send)}</button>
    </form>
  )

  const live = (r: VisitorRequest) => (r.status === 'pending' || r.status === 'accepted') && new Date(r.start_at) > new Date()
  const ticket = (r: VisitorRequest) => {
    const a = new Date(r.start_at), b = new Date(r.end_at)
    return (
      <li key={r.id} className="ticket" onClick={(ev) => { if ((ev.target as Element).closest('button')) return; if (r.status === 'accepted') fun.stamp(r.id); else if (r.status === 'refused') fun.appeal(r.id) }}>
        <span className="ticket-day">{fmtDow.format(a)}<b>{a.getDate()}</b>{fmtMonth.format(a)}</span>
        <div className="ticket-in">
          <strong>{r.motif || 'Rendez-vous'}</strong>
          <span className="muted">{hm(a)} → {hm(b)}{r.moved && r.status === 'accepted' && ' · 🕒 horaire modifié'}</span>
          <span className={`st ${r.status}`}>{(vip ? VIP_STATUS : STATUS_FUN)[r.status]}</span>
          {live(r) && (leaving === r.id ? (
            <div className="ticket-acts"><span>Retirer cette demande ?</span>
              <button type="button" className="link" onClick={() => setLeaving(undefined)}>Non</button>
              <button type="button" className="link danger" onClick={async () => { setLeaving(undefined); try { await backend.withdraw(id, memory.token(), r.id); void load() } catch (err) { setSent(`⚠️ ${(err as Error).message}`) } }}>Oui, retirer</button>
            </div>
          ) : (
            <div className="ticket-acts">
              <button type="button" className="link" onClick={() => {
                setEditing(r.id); if (!name.trim()) setName(r.name); setMotif(r.motif); setMessage(r.message ?? ''); setOther(!!r.motif && !ACTIVITIES.some((x) => activityMotif(x) === r.motif))
                choose(dayKey(a), hm(a), b.getDate() !== a.getDate() ? '23:59' : hm(b), true)
              }}>Modifier</button>
              {r.status === 'pending' && <button type="button" className="link danger" onClick={() => setLeaving(r.id)}>Retirer</button>}
            </div>
          ))}
        </div>
        {fun.review?.id === r.id && <Var done={fun.review.done} />}
        {fun.reviewed.has(r.id) && <span className="stamp" aria-hidden="true">Flemme<br />confirmée</span>}
        {fun.stamped.has(r.id) && <span className="stamp" aria-hidden="true">Vu par les<br />commissaires</span>}
      </li>
    )
  }
  const coming = mine.filter(live), past = mine.filter((r) => !live(r))

  const under = (
    <>
      {vip && <p className="wristband" aria-hidden="true"><span>{'VIP · Accès total · '.repeat(6)}</span></p>}
      <div className="grand-in">
        {/* Ce qui a bougé pour la personne passe avant tout le reste : la réponse, puis ses demandes en cours */}
        <div className="news-top" ref={newsRef}>
          {sent ? <p className="sent" role="status">{sent}</p> : answer && <p className="sent">{answer}</p>}
          {coming.length > 0 && <ul className="tickets">{coming.map(ticket)}</ul>}
          {topEgg && <p className="dispo-info">{topEgg}</p>}
          {todayRace && sel !== today && <p className="dispo-info">Aujourd’hui · {todayRace}</p>}
        </div>
        <div className="dispo-strip" onScroll={fun.strip}>
          {days.map((k, i) => {
            const d = keyToDate(k), n = blockHours(openBlocks(slots, k)), sign = dateEgg(k, '', nick)?.startsWith('🎂') ? '🎂' : raceNote(sports, k, nick) && '🏁'
            return (
              <button type="button" key={k} className={k === sel ? 'on' : ''} aria-pressed={k === sel} aria-label={`${fmtDay.format(d)}, ${n ? `${Math.round(n)} h libres` : 'complet'}`} onClick={() => choose(k)}>
                {(i === 0 || d.getDate() === 1) && <span className="strip-month">{fmtMonth.format(d)}</span>}
                <small>{k === today ? 'auj.' : fmtDow.format(d)}</small><b>{d.getDate()}</b>
                <DayBar slots={slots} day={k} />
                {sign && <em>{sign}</em>}
              </button>
            )
          })}
          <button type="button" className="beyond" aria-label="La suite du calendrier" onClick={() => fun.open('bout')}><b aria-hidden="true">🔮</b></button>
        </div>
        <h2 className="dispo-dayname">{fmtDay.format(keyToDate(sel))}</h2>
        {selRace && <p className="dispo-info">{selRace}</p>}
        {blocks.some((x) => !('taken' in x)) ? (
          <>
            {vip && blocks.every((x) => x.k === 'busy') && <p className="dispo-info">{line(lines.fullDay(nick))}</p>}
            {daytime.length > 0 && <div className="dispo-pills">{daytime}</div>}
            {w && <p className="dispo-work">{line(lines.atWork(nick, hourLabel(w[0]), hourLabel(w[1])))}</p>}
            {night.length > 0 && <div className="dispo-pills night">{night}</div>}
          </>
        ) : <p className="dispo-empty">😴 {vip ? 'Trop tard pour aujourd’hui. Même le videur est rentré.' : line(lines.fullDay(nick))}</p>}
      </div>
      {picked && <div className="stub">{form}</div>}
    </>
  )
  return (
    <>
      <Sky scene={{ kind: 'ciel', veil: .1, horizon: .3 }} night={!!vip} />
      <main className={`dispo${gp ? ' gp' : ''}${fun.trick ? ` ${fun.trick}` : ''}${vip ? ' vip' : ''}${fun.mirrored ? ' mirrored' : ''}${fun.lean === undefined ? '' : ' lean'}`} style={{ '--lean': fun.lean ?? 0, '--mid': fun.mid && `${fun.mid}px` } as CSSProperties} {...fun.pageTouch}>
        <Pass {...fun.pass} under={under}>
          {vip && <Stage {...fun.crowd} />}
          {vip && <button type="button" className="crowd" aria-label="Faire chanter le public" onClick={(ev) => { ev.stopPropagation(); fun.chant() }} />}
          <div className="who">
            {fun.mascot(baseMood)}
            <div>
              {vip ? <h1><span className="headline" style={headline(vip)}>{vip}</span><small>en tête d’affiche chez {nick}</small></h1>
                : <h1>{gp ? `🏁 Grille de départ de ${nick}` : line(lines.title(nick))}</h1>}
              <p className="greet"><span>{vip ? line(VIP_GREET) : greeting(new Date(), nick, name.trim(), accepted)}</span>{myBadge && <span className="badge">{myBadge}</span>}{visits >= 100 && <span className="badge">💯 Fan n°1</span>}{fun.complete && <span className="badge">🕵️ Grand commissaire</span>}</p>
            </div>
          </div>
          {note && <p className="dispo-quote">« {nb(note)} »</p>}
        </Pass>
        <footer className="foot">
          {past.length > 0 && <><h2 className="day">{line(lines.mine)}</h2><ul className="tickets">{past.map(ticket)}</ul></>}
          {duel && <a className="card duel-link" href={`#/defi/${id}`}><span aria-hidden="true">⚔️</span><span className="grow"><b>Bats {nick} aux pronos</b><small className="muted block">Les matchs du PSG, et un classement</small></span></a>}
          <p className="dispo-info">{line(lines.intro)}{updated && Date.now() - new Date(updated).getTime() > OLD && ` Mis à jour le ${new Date(updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`}</p>
          <Hunt found={fun.found} />
        </footer>
      </main>
      {fun.overlay}
    </>
  )
}

/** Matin ou soir : on voit d'un coup d'œil ce qui est libre */
const DayBar = ({ slots, day }: { slots: Slot[]; day: string }) => (
  <span className="day-bar" aria-hidden="true">{dayBar(slots, day).map((x, i) => <i key={i} className={x.k} style={{ left: `${x.from}%`, width: `${x.to - x.from}%` }} />)}</span>
)
