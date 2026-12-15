import { useCallback, useEffect, useState } from 'react'
import { addDays, dayKey, keyToDate, mondayOf } from '../dates'
import { rpc, secret, SHARE_DAYS, slotState, type RdvRequest, type Slot } from '../share'

// Page publique ouverte par le lien partagé : occupé / peut-être / libre, et demande de rendez-vous.
// Aucune donnée de Paddock ici : seulement les créneaux publiés (sans texte).

const VISITOR = 'paddock:visiteur'
const visitor = () => localStorage.getItem(VISITOR) ?? (localStorage.setItem(VISITOR, secret()), localStorage.getItem(VISITOR)!)
const fmtDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hm = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const STATUS = { pending: '⏳ en attente', accepted: '✅ acceptée', refused: '❌ refusée', cancelled: '🚫 annulée', withdrawn: '↩️ retirée' }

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
  const [week, setWeek] = useState(0)
  const [mine, setMine] = useState<RdvRequest[]>([])
  const [date, setDate] = useState<string>()
  const [start, setStart] = useState('12:00')
  const [end, setEnd] = useState('13:00')
  const [name, setName] = useState(() => localStorage.getItem('paddock:nom') ?? '')
  const [motif, setMotif] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState<string>()

  const load = useCallback(async () => {
    try {
      const [s] = await rpc<{ busy: Slot[]; pending?: Slot[]; updated_at: string }[]>('get_share', { p_share: id })
      if (!s) { setError('Ce lien ne marche plus.'); return }
      setSlots([...s.busy, ...(s.pending ?? [])])
      setUpdated(s.updated_at)
      setMine(await rpc<RdvRequest[]>('visitor_requests', { p_share: id, p_visitor: visitor() }))
    } catch (e) {
      setError((e as Error).message)
    }
  }, [id])
  useEffect(() => { void load() }, [load])

  if (error) return <main><h1>Disponibilités</h1><p className="empty">{error}</p></main>
  if (!slots) return <main><h1>Disponibilités</h1><p className="muted">Chargement…</p></main>

  const today = dayKey(new Date())
  const last = dayKey(addDays(new Date(), SHARE_DAYS))
  const monday = addDays(mondayOf(new Date()), week * 7)
  const days = Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i)))
  const s = date ? new Date(`${date}T${start}`) : null
  const e = date ? new Date(`${date}T${end}`) : null
  const valid = s && e && e > s && s > new Date()
  const state = valid ? slotState(slots, s!, e!) : null

  const send = async () => {
    if (!valid || state === 'busy' || !name.trim()) return
    try {
      localStorage.setItem('paddock:nom', name.trim())
      await rpc('request_slot', { p_share: id, p_name: name.trim(), p_motif: motif.trim(), p_message: message.trim(), p_start: s!.toISOString(), p_end: e!.toISOString(), p_visitor: visitor() })
      setSent('Demande envoyée ✅ Tu verras ici si elle est acceptée.')
      setDate(undefined); setMotif(''); setMessage('')
      void load()
    } catch (err) {
      setSent(`⚠️ ${(err as Error).message}`)
    }
  }

  return (
    <main className="dispo">
      <h1>Disponibilités</h1>
      <p className="muted">Touche un jour pour demander un rendez-vous.{updated && ` Mis à jour le ${new Date(updated).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`}</p>
      <p className="legend"><i className="free" /> libre <i className="maybe" /> peut-être <i className="busy" /> occupé <i className="pending" /> déjà demandé</p>
      <div className="row">
        <button disabled={week === 0} onClick={() => setWeek(week - 1)}>‹</button>
        <strong className="grow center">Semaine du {monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</strong>
        <button disabled={week >= 4} onClick={() => setWeek(week + 1)}>›</button>
      </div>
      <div className="hours"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
      {days.map((k) => {
        const off = k < today || k > last
        return (
          <button key={k} className={`dispo-day${date === k ? ' sel' : ''}`} disabled={off} onClick={() => (setDate(k), setSent(undefined))}>
            <span className="dispo-label">{fmtDay.format(keyToDate(k))}</span>
            <span className="dispo-bar">
              {!off && daySegments(slots, k).map((x, i) => <i key={i} className={x.k} style={{ left: `${(x.a / 1440) * 100}%`, width: `${((x.b - x.a) / 1440) * 100}%` }} />)}
            </span>
            {!off && <small className="muted">{daySegments(slots, k).map((x) => `${{ busy: 'occupé', maybe: 'peut-être', pending: 'déjà demandé' }[x.k]} ${hm(new Date(keyToDate(k).getTime() + x.a * 60000))}–${x.b >= 1440 ? '24:00' : hm(new Date(keyToDate(k).getTime() + x.b * 60000))}`).join(' · ') || 'libre toute la journée'}</small>}
          </button>
        )
      })}

      {date && (
        <form className="card stack" onSubmit={(ev) => (ev.preventDefault(), void send())}>
          <strong>Demander un rendez-vous · {fmtDay.format(keyToDate(date))}</strong>
          <div className="row">
            <label className="grow">De <input type="time" step={900} value={start} onChange={(ev) => setStart(ev.target.value)} /></label>
            <label className="grow">à <input type="time" step={900} value={end} onChange={(ev) => setEnd(ev.target.value)} /></label>
          </div>
          {state === 'busy' && <small className="danger">Déjà occupé sur ce créneau, choisis un autre horaire.</small>}
          {state === 'pending' && <small className="muted">Quelqu'un a déjà demandé ce créneau : tu peux quand même envoyer ta demande, elle sera étudiée.</small>}
          {state === 'maybe' && <small className="muted">Peut-être disponible sur ce créneau : la demande sera étudiée.</small>}
          {!valid && <small className="muted">Choisis une heure de fin après le début, dans le futur.</small>}
          <input required maxLength={60} value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Ton nom" />
          <input maxLength={80} value={motif} onChange={(ev) => setMotif(ev.target.value)} placeholder="Motif (ex. café, appel…)" />
          <textarea maxLength={500} value={message} onChange={(ev) => setMessage(ev.target.value)} placeholder="Message (facultatif)" />
          <button disabled={!valid || state === 'busy' || !name.trim()}>Envoyer la demande</button>
        </form>
      )}
      {sent && <p>{sent}</p>}

      {mine.length > 0 && (
        <>
          <h2 className="day">Mes demandes</h2>
          <ul className="tasks">
            {mine.map((r) => (
              <li key={r.id}>
                <span className="grow">{r.motif || 'Rendez-vous'}<small className="muted" style={{ display: 'block' }}>{new Date(r.start_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} → {hm(new Date(r.end_at))}</small></span>
                {STATUS[r.status]}
                {r.status === 'pending' && <button className="link danger" onClick={async () => { await rpc('withdraw_request', { p_share: id, p_id: r.id, p_visitor: visitor() }); void load() }}>Retirer</button>}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
