import { useCallback, useEffect, useRef, useState } from 'react'
import { addDays, dayKey, keyToDate, mondayOf } from '../dates'
import { secret, SHARE_DAYS, slotState, type Slot } from '../share'
import { backend, type VisitorRequest } from '../shareClient'
import { habit, liveMatch, rollMask, timeEgg, UNICORN, wordEgg } from '../fun'
import { badge, dateEgg, greeting, MASCOT, newAnswers, raceNote, type FollowedEvent, type Mood } from '../fun'
import { ACTIVITIES, activityMotif, DEFAULT_NICK, KONAMI_LENGTH, konamiStep, LINES, pick, STATUS_FUN, swipe, tease } from '../fun'

// Page publique ouverte par le lien partagé : occupé / peut-être / libre, et demande de rendez-vous.
// Aucune donnée de Paddock ici : seulement les créneaux publiés (sans texte).

const VISITOR = 'paddock:visiteur'
const visitor = () => localStorage.getItem(VISITOR) ?? (localStorage.setItem(VISITOR, secret()), localStorage.getItem(VISITOR)!)
const fmtDow = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const pad = (n: number) => String(n).padStart(2, '0')
const hhmm = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`
/**
 * Blocs de 4 h (0h, 4h, 8h, 12h, 16h, 20h). Pour chacun : la plus longue plage non occupée encore à venir
 * (arrondie au quart d'heure), son état le plus prudent, et si elle couvre tout le bloc.
 */
function openBlocks(slots: Slot[], key: string) {
  const seg = daySegments(slots, key)
  const d0 = keyToDate(key).getTime()
  const nowM = Math.ceil((Date.now() - d0) / 60000 / 15) * 15
  const rank = { pending: 2, maybe: 1 } as const
  return [0, 4, 8, 12, 16, 20].flatMap((h) => {
    const a0 = h * 60, b0 = a0 + 240
    let spans: [number, number][] = [[Math.max(a0, nowM), b0]]
    for (const x of seg.filter((x) => x.k === 'busy')) {
      spans = spans.flatMap(([a, b]) => (x.b <= a || x.a >= b ? [[a, b]] : [[a, Math.min(b, x.a)], [Math.max(a, x.b), b]]) as [number, number][])
    }
    spans = spans.map(([a, b]) => [Math.ceil(a / 15) * 15, Math.floor(b / 15) * 15] as [number, number]).filter(([a, b]) => b - a >= 30)
    if (!spans.length) return []
    const [a, b] = spans.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0]
    const k = seg.filter((x) => x.k !== 'busy' && x.a < b && x.b > a).map((x) => x.k as 'pending' | 'maybe').sort((x, y) => rank[y] - rank[x])[0] ?? 'free'
    return [{ h, a, b, k, full: a === a0 && b === b0 }]
  })
}
const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const SEEN = 'paddock:vus'
const ACCEPTED = 'paddock:acceptes'
const readJson = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return d } }

const LEGEND = { free: 'libre', maybe: 'peut-être', busy: 'occupé', pending: 'déjà demandé' }
const LEGEND_GP = { free: 'piste libre', maybe: 'drapeau jaune', busy: 'au stand', pending: 'en qualif' }

/** Pluie d'emojis (easter egg) */
function Rain({ emoji }: { emoji: string }) {
  const [drops] = useState(() => Array.from({ length: 28 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.8, s: 0.8 + Math.random() * 0.8 })))
  return <div className="rain" aria-hidden>{drops.map((p) => <span key={p.i} style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, fontSize: `${p.s * 24}px` }}>{emoji}</span>)}</div>
}

/** Morceaux d'un jour (0–24 h) : [début, fin, type] en minutes */
function daySegments(slots: Slot[], key: string) {
  const d0 = keyToDate(key).getTime()
  const d1 = addDays(keyToDate(key), 1).getTime()
  return slots
    .map((x) => [Math.max(new Date(x.s).getTime(), d0), Math.min(new Date(x.e).getTime(), d1), x.k] as const)
    .filter(([a, b]) => b > a)
    .map(([a, b, k]) => ({ a: (a - d0) / 60000, b: (b - d0) / 60000, k }))
}

export default function Dispo({ id }: { id: string }) {
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [updated, setUpdated] = useState<string>()
  const [error, setError] = useState<string>()
  const [mine, setMine] = useState<VisitorRequest[]>([])
  const [date, setDate] = useState<string>()
  const [start, setStart] = useState('12:00')
  const [end, setEnd] = useState('13:00')
  const [name, setName] = useState(() => localStorage.getItem('paddock:nom') ?? '')
  const [motif, setMotif] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState<string>()
  const [nick, setNick] = useState(DEFAULT_NICK)
  const [other, setOther] = useState(false)
  const [rain, setRain] = useState<{ emoji: string; n: number }>()
  const [gp, setGp] = useState(false)
  const [note, setNote] = useState<string>()
  const [sports, setSports] = useState<FollowedEvent[]>([])
  const [mood, setMood] = useState<Mood>()
  const [answer, setAnswer] = useState<string>()
  const [accepted, setAccepted] = useState(() => readJson<string[]>(ACCEPTED, []).length)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/sports.json`).then((r) => r.json()).then((d: { events: FollowedEvent[] }) => setSports(d.events)).catch(() => {})
  }, [])
  const [t] = useState(() => ({ seed: Math.random() }))
  const line = <T,>(l: readonly T[]) => l[Math.floor(t.seed * l.length)]
  const taps = useRef(0)
  const konami = useRef(0)
  const touch = useRef<{ x: number; y: number } | undefined>(undefined)
  const party = (emoji: string) => { setRain({ emoji, n: Date.now() }); setTimeout(() => setRain(undefined), 3500) }
  const flash = (m: Mood) => { setMood(m); setTimeout(() => setMood(undefined), 4000) }
  const onTouchStart = (ev: React.TouchEvent) => { const p = ev.touches[0]; touch.current = { x: p.clientX, y: p.clientY } }
  const onTouchEnd = (ev: React.TouchEvent) => {
    const a = touch.current, p = ev.changedTouches[0]
    if (!a) return
    if (window.scrollY <= 0 && a.y < 220 && p.clientY - a.y > 140) say('Tu cherches quoi là-haut ? 👀')
    konami.current = konamiStep(konami.current, swipe(p.clientX - a.x, p.clientY - a.y))
    if (konami.current === KONAMI_LENGTH) { konami.current = 0; setGp(!gp); party('🏁') }
  }
  // Easter eggs saison 2 : masques (appui long), chute (glisser vers le bas), sieste (1 min sans rien), tirer en haut
  const [mask, setMask] = useState<string>()
  const [drop, setDrop] = useState(0)
  const [asleep, setAsleep] = useState(false)
  const [eggMsg, setEggMsg] = useState<string>()
  const [visits] = useState(() => { const n = +(localStorage.getItem('paddock:visites') ?? 0) + 1; localStorage.setItem('paddock:visites', String(n)); return n })
  const maskN = useRef(0)
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const faceTouch = useRef<number | undefined>(undefined)
  const say = (m: string) => { setEggMsg(m); setTimeout(() => setEggMsg((x) => (x === m ? undefined : x)), 4000) }
  const wordFx = wordEgg(`${name} ${message}`, nick)
  const firedWord = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!wordFx || firedWord.current === wordFx.msg) return
    firedWord.current = wordFx.msg
    if (wordFx.rain) party(wordFx.rain)
    if (wordFx.gp) setGp(true)
  }, [wordFx?.msg]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let t = setTimeout(() => setAsleep(true), 60000)
    const wake = () => { setAsleep(false); clearTimeout(t); t = setTimeout(() => setAsleep(true), 60000) }
    const evs = ['pointerdown', 'keydown', 'scroll'] as const
    evs.forEach((e) => window.addEventListener(e, wake, { passive: true }))
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, wake)) }
  }, [])
  const faceDown = (ev: React.PointerEvent) => {
    ev.stopPropagation()
    ev.currentTarget.setPointerCapture(ev.pointerId)
    faceTouch.current = ev.clientY
    press.current = setTimeout(() => {
      const m = rollMask(maskN.current++)
      setMask(m)
      if (m === UNICORN) { say('Tu as trouvé la licorne, fais une capture ! 🦄✨'); party('🦄') }
    }, 500)
  }
  const faceUp = (ev: React.PointerEvent) => {
    clearTimeout(press.current)
    if (faceTouch.current !== undefined && ev.clientY - faceTouch.current > 60) clearTimeout(press.current)
    if (faceTouch.current !== undefined && ev.clientY - faceTouch.current > 60) { setDrop(Date.now()); say('Aïe 🤕') }
    faceTouch.current = undefined
  }
  const tapTitle = () => { if (++taps.current % 7 === 0) party(pick(['⭐', '🏎️', '🧱', '🌸', '💙'])) }

  const load = useCallback(async () => {
    try {
      const s = await backend.get(id)
      if (!s) { setError('gone'); return }
      setSlots(s.slots)
      if (s.nickname) setNick(s.nickname)
      setUpdated(s.updatedAt)
      setNote(s.note)
      const list = await backend.mine(id, visitor())
      setMine(list)
      // Habitué : RDV validés retenus sur ce téléphone ; réponses découvertes une seule fois
      const ids = [...new Set([...readJson<string[]>(ACCEPTED, []), ...list.filter((r) => r.status === 'accepted').map((r) => r.id)])]
      localStorage.setItem(ACCEPTED, JSON.stringify(ids))
      setAccepted(ids.length)
      const seen = readJson<Record<string, string>>(SEEN, {})
      const fresh = newAnswers(list, seen)
      const n = s.nickname ?? DEFAULT_NICK
      if (fresh.some((r) => r.status === 'accepted')) { party('🎊'); flash('party'); setAnswer(`${n} a dit oui 🎉 Tu peux te préparer.`) }
      else if (fresh.length) setAnswer(`${n} a dit flemme, mais avec amour 💔`)
      for (const r of list) seen[r.id] = r.status
      localStorage.setItem(SEEN, JSON.stringify(seen))
    } catch (e) {
      setError((e as Error).message)
    }
  }, [id])
  useEffect(() => { void load() }, [load])

  if (error) return <main><h1>Oups</h1><p className="empty">{error === 'gone' ? line(LINES.dead) : `⚠️ ${error}`}</p></main>
  if (!slots) return <main><h1>{DEFAULT_NICK}</h1><p className="muted">{line(LINES.loading)}</p></main>

  const today = dayKey(new Date())
  // Bandeau : aujourd'hui → fin de la période partagée
  const days = Array.from({ length: SHARE_DAYS + 1 }, (_, i) => dayKey(addDays(new Date(), i)))
  const sel = date ?? today
  const choose = (k: string, st?: string, en?: string) => { setDate(k); setSent(undefined); if (st) setStart(st); if (en) setEnd(en) }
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
  const selHours = openBlocks(slots, date ?? today).reduce((n, x) => n + (x.b - x.a) / 60, 0)
  const dayMood: Mood = date ? (selHours === 0 ? 'busy' : selHours >= 12 ? 'free' : 'idle') : weekFree ? 'free' : 'idle'
  const face = asleep ? '😴' : mask ?? MASCOT[mood ?? (state === 'busy' ? 'busy' : state === 'pending' ? 'pending' : dayMood)]
  const myBadge = badge(accepted)
  const todayRace = raceNote(sports, today, nick)

  const send = async () => {
    if (!valid || state === 'busy' || !name.trim()) return
    try {
      localStorage.setItem('paddock:nom', name.trim())
      await backend.request(id, visitor(), { name: name.trim(), motif: motif.trim(), message: message.trim(), start: s!.toISOString(), end: e!.toISOString() })
      setSent(pick(LINES.sent(nick)))
      setDate(undefined); setMotif(''); setMessage(''); setOther(false); party('🎉'); flash('sent')
      void load()
    } catch (err) {
      setSent(`⚠️ ${(err as Error).message}`)
    }
  }

  const formNode = (
        <form className="card stack" onSubmit={(ev) => (ev.preventDefault(), void send())}>
          <strong>{line(LINES.form(nick))} · {fmtDay.format(keyToDate(date ?? today))}</strong>
          <div className="row">
            <label className="grow">De <input type="time" step={60} value={start} onChange={(ev) => setStart(ev.target.value)} /></label>
            <label className="grow">à <input type="time" step={60} value={end} onChange={(ev) => setEnd(ev.target.value)} /></label>
          </div>
          {state === 'busy' && <small className="danger">{line(LINES.busy)}</small>}
          {state === 'pending' && <small className="muted">{line(LINES.pending)}</small>}
          {state === 'maybe' && <small className="muted">{line(LINES.maybe)}</small>}
          {!valid && <small className="muted">{LINES.invalid[0]}</small>}
          <label>C'est qui ? <input required maxLength={60} value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Ton prénom, ton blaze…" /></label>
          <span>On fait quoi ? <small className="muted">(facultatif)</small></span>
          <div className="chips">
            {ACTIVITIES.map((a) => {
              const m = activityMotif(a)
              return <button type="button" key={a.label} className={!other && motif === m ? 'on' : ''} onClick={() => { setOther(false); setMotif(motif === m ? '' : m) }}>{m}</button>
            })}
            <button type="button" className={other ? 'on' : ''} onClick={() => { setOther(!other); setMotif('') }}>✏️ Autre</button>
          </div>
          {other && <input maxLength={80} value={motif} onChange={(ev) => setMotif(ev.target.value)} placeholder="Dis-moi tout" autoFocus />}
          <textarea maxLength={500} value={message} onChange={(ev) => setMessage(ev.target.value)} placeholder="Un petit mot ? (facultatif)" />
          {race && <small className="muted">{race}</small>}
          {(egg ?? wordFx?.msg ?? habitNote ?? joke) && <small className="tease">{egg ?? wordFx?.msg ?? habitNote ?? joke}</small>}
          <button disabled={!valid || state === 'busy' || !name.trim()}>{line(LINES.send)}</button>
        </form>
  )
  return (
    <main className={`dispo${gp ? ' gp' : ''}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {rain && <Rain key={rain.n} emoji={rain.emoji} />}
      <section className="dispo-hero" onClick={tapTitle}>
        <div key={drop} className={`dispo-face${drop ? ' drop' : ''}`} onPointerDown={faceDown} onPointerUp={faceUp} onPointerCancel={() => clearTimeout(press.current)} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); setAsleep(false) }}>{face}{asleep && <small className="zzz">💤</small>}</div>
        <h1>{gp ? `🏁 Grille de départ de ${nick}` : line(LINES.title(nick))}</h1>
        <p className="greet">{greeting(new Date(), nick, name.trim(), accepted)}{myBadge && <span className="badge">{myBadge}</span>}{visits >= 100 && <span className="badge">💯 Fan n°1</span>}</p>
        {note && <p className="dispo-quote">« {note} »</p>}
      </section>
      {answer && <p className="card">{answer}</p>}
      {topEgg && <p className="card">{topEgg}</p>}
      {eggMsg && <p className="egg-toast">{eggMsg}</p>}
      {todayRace && <p className="muted">Aujourd'hui · {todayRace}</p>}
      <div className="dispo-strip">
        {days.map((k) => {
          const d = keyToDate(k)
          const n = openBlocks(slots, k).reduce((t, x) => t + (x.b - x.a) / 60, 0)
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
        const blocks = openBlocks(slots, sel)
        return blocks.length ? (
          <>
            <div className="dispo-pills">{blocks.map((x) => (
              <button key={x.h} className={`${x.k}${date === sel && start === hhmm(x.a) ? ' on' : ''}`} onClick={() => choose(sel, hhmm(x.a), x.b >= 1440 ? '23:59' : hhmm(x.b))}>
                {pad(x.h)}h<small>{x.full ? `→ ${pad((x.h + 4) % 24)}h` : `${hhmm(x.a)}–${x.b >= 1440 ? '24:00' : hhmm(x.b)}`}</small>
              </button>
            ))}</div>
            <p className="legend"><i className="free" /> {legend.free} <i className="maybe" /> {legend.maybe} <i className="pending" /> {legend.pending}</p>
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
                {r.status === 'pending' && <button className="link danger" onClick={async () => { await backend.withdraw(id, visitor(), r.id); void load() }}>Retirer</button>}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
