// Sondage « On se voit quand ? » côté app : proposer des dates, envoyer le lien, suivre les votes, retenir une date.
import { useCallback, useEffect, useState } from 'react'
import { uid, useStore } from '../store'
import { useShare } from '../ShareProvider'
import { useItemEditor } from '../ItemEditor'
import { addDays, dayKey } from '../dates'
import { POLL_LIMITS, pollCount, slotLabel, type PollView } from '../poll'
import { MissingRpc, secret, shareUrl } from '../share'
import { backend } from '../shareClient'
import { sendLink } from '../sendLink'
import type { Poll, PollSlot, UserEvent } from '../types'

interface Row { id: string; day: string; from: string; to: string }
const s = (n: number) => (n > 1 ? 's' : '')
/** Une fin avant le début = le lendemain (21:00 → 01:00) */
function toSlot(r: Row): PollSlot | undefined {
  const a = new Date(`${r.day}T${r.from}`), b = new Date(`${r.day}T${r.to}`)
  if (isNaN(+a) || isNaN(+b)) return undefined
  if (b <= a) b.setDate(b.getDate() + 1)
  return { start: a.toISOString(), end: b.toISOString() }
}
/** Trois soirs de la semaine qui vient, à corriger : vendredi, samedi, dimanche */
function firstRows(): Row[] {
  const now = new Date(), friday = addDays(now, ((5 - now.getDay() + 7) % 7) || 7)
  return [0, 1, 2].map((n) => ({ id: uid(), day: dayKey(addDays(friday, n)), from: '19:00', to: '22:00' }))
}
export const openPolls = (polls: Poll[], now: Date) => polls.filter((p) => p.chosen === undefined && p.slots.some((x) => new Date(x.end) > now))
const eventId = (p: Poll) => `sondage-${p.id}`

/** Votes d'un sondage, relus à l'affichage et au retour sur l'app */
function useVotes(id: string) {
  const [view, setView] = useState<PollView | null>()
  const [error, setError] = useState<string>()
  const load = useCallback(() => backend.poll(id, '').then((v) => { setView(v); setError(undefined) }, (e: Error) => setError(e.message)), [id])
  useEffect(() => {
    void load()
    const back = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load])
  return { view, error }
}

function PollCard({ p }: { p: Poll }) {
  const { update } = useStore()
  const share = useShare()
  const { view, error } = useVotes(p.id)
  const [msg, setMsg] = useState<string>()
  const [busy, setBusy] = useState(false)
  const votes = view?.votes ?? [], rows = pollCount(p.slots, votes)
  const run = async (fn: () => Promise<string | undefined | void>) => {
    setBusy(true)
    try { setMsg((await fn()) ?? undefined) } catch (e) { setMsg(`⚠️ ${(e as Error).message}`) } finally { setBusy(false) }
  }
  const choose = (i: number) => run(async () => {
    await backend.closePoll(await share.ensure(), p.id, i)
    const event: UserEvent = { id: eventId(p), section: 'sorties', title: p.title, ...p.slots[i], ...(rows[i].who.length ? { note: `Avec ${rows[i].who.join(', ')}` } : {}) }
    update((d) => ({ ...d, polls: d.polls.map((x) => (x.id === p.id ? { ...x, chosen: i } : x)), events: [...d.events.filter((e) => e.id !== event.id), event] }))
    return '✓ Dans ton calendrier. Tes potes voient la date retenue.'
  })
  const reopen = () => run(async () => {
    await backend.closePoll(await share.ensure(), p.id)
    update((d) => ({ ...d, polls: d.polls.map((x) => { if (x.id !== p.id) return x; const { chosen: _, ...rest } = x; return rest }), events: d.events.filter((e) => e.id !== eventId(p)) }))
  })
  // Les votes des autres partent avec : pas d'« Annuler » possible
  const drop = () => run(async () => {
    if (!confirm('Supprimer ce sondage et ses votes ? Le lien ne marchera plus.')) return
    await backend.dropPoll(await share.ensure(), p.id)
    update((d) => ({ ...d, polls: d.polls.filter((x) => x.id !== p.id) }))
  })
  return (
    <section className="card poll">
      <h3>{p.title}</h3>
      <p className="muted">{error ? `⚠️ ${error}` : view === undefined ? 'Lecture des votes…' : view === null ? 'Ce sondage n’est plus en ligne.' : votes.length ? `${votes.length} réponse${s(votes.length)} : ${votes.map((v) => v.n).join(', ')}` : 'Personne n’a encore répondu.'}</p>
      <ul>
        {rows.map((r) => { const l = slotLabel(r.slot); return (
          <li key={r.i} className={p.chosen === r.i ? 'won' : r.best && p.chosen === undefined ? 'best' : ''}>
            <span className="grow"><b>{l.day}</b><small className="muted block">{l.time}{r.who.length > 0 && ` · ${r.who.join(', ')}`}</small></span>
            <b className="poll-n" aria-label={`${r.who.length} disponible${s(r.who.length)}`}>{r.who.length}</b>
            {p.chosen === undefined ? <button type="button" className="do" disabled={busy} onClick={() => void choose(r.i)}>Retenir</button> : p.chosen === r.i && <span className="st accepted">C’est calé</span>}
          </li>
        ) })}
      </ul>
      <div className="row">
        <button type="button" className="grow" onClick={() => void run(() => sendLink(shareUrl(p.id, 'sondage'), p.title))}>Envoyer le lien</button>
        {p.chosen !== undefined && <button type="button" disabled={busy} onClick={() => void reopen()}>Rouvrir</button>}
        <button type="button" className="danger" disabled={busy} onClick={() => void drop()}>Supprimer</button>
      </div>
      {msg && <p className="muted" role="status">{msg}</p>}
    </section>
  )
}

export function PollForm() {
  const { data, update } = useStore()
  const share = useShare()
  const [title, setTitle] = useState('')
  const [rows, setRows] = useState(firstRows)
  const [asking, setAsking] = useState(!data.polls.length)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const set = (id: string, p: Partial<Row>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const slots = rows.map(toSlot), now = new Date()
  const late = slots.some((x) => x && new Date(x.start) <= now), ok = !!title.trim() && slots.every(Boolean) && !late
  const save = async () => {
    if (!ok || busy) return
    setBusy(true)
    setError(undefined)
    try {
      const p: Poll = { id: secret(), title: title.trim(), slots: (slots as PollSlot[]).sort((a, b) => a.start.localeCompare(b.start)), createdAt: dayKey(now) }
      await backend.openPoll(await share.ensure(), p)
      update((d) => ({ ...d, polls: [p, ...d.polls] }))
      setTitle('')
      setRows(firstRows())
      setAsking(false)
    } catch (e) {
      setError(e instanceof MissingRpc ? e.message : `Pas envoyé : ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h2>🗳️ On se voit quand ?</h2>
      {data.polls.map((p) => <PollCard key={p.id} p={p} />)}
      {!asking ? <button type="button" className="add-wide" onClick={() => setAsking(true)}>+ Nouveau sondage</button> : (
        <form className="form" onSubmit={(e) => { e.preventDefault(); void save() }}>
          <p className="muted">Propose des dates, envoie le lien : chacun coche quand il peut. Seuls le titre et les dates partent en ligne.{!share.enabled && ' Ça active aussi ton lien de partage (occupé ou libre).'}</p>
          <input value={title} maxLength={POLL_LIMITS.title} onChange={(e) => setTitle(e.target.value)} aria-label="Titre" placeholder="Ex. Resto coréen" />
          {rows.map((r, i) => (
            <div key={r.id} className="poll-row">
              <input type="date" aria-label={`Date ${i + 1}`} value={r.day} onChange={(e) => e.target.value && set(r.id, { day: e.target.value })} />
              {rows.length > POLL_LIMITS.min && <button type="button" className="link" aria-label={`Enlever la date ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>Enlever</button>}
              <div className="times">
                <input type="time" aria-label={`Début ${i + 1}`} value={r.from} onChange={(e) => e.target.value && set(r.id, { from: e.target.value })} />
                <span aria-hidden="true">→</span>
                <input type="time" aria-label={`Fin ${i + 1}`} value={r.to} onChange={(e) => e.target.value && set(r.id, { to: e.target.value })} />
              </div>
            </div>
          ))}
          {rows.length < POLL_LIMITS.max && <button type="button" onClick={() => setRows([...rows, { ...rows.at(-1)!, id: uid(), day: dayKey(addDays(new Date(`${rows.at(-1)!.day}T12:00`), 1)) }])}>+ Une autre date</button>}
          {late && <p className="danger">Une des dates est déjà passée.</p>}
          {error && <p className="danger" role="alert">{error}</p>}
          <button disabled={!ok || busy}>{busy ? 'Création…' : 'Créer le sondage'}</button>
        </form>
      )}
    </>
  )
}

/** Accueil : les sondages en attente d'une date */
export function PollsWaiting() {
  const { data } = useStore()
  return openPolls(data.polls, new Date()).slice(0, 2).map((p) => <Waiting key={p.id} p={p} />)
}
function Waiting({ p }: { p: Poll }) {
  const { create } = useItemEditor()
  const { view } = useVotes(p.id)
  const n = view?.votes.length ?? 0
  if (!n) return null
  const best = pollCount(p.slots, view!.votes).filter((r) => r.best)
  return (
    <button type="button" className="card week-card" onClick={() => create('sondage')}>
      <span aria-hidden="true">🗳️</span><span className="grow"><b>{p.title}</b><small className="muted block">{n} réponse{s(n)}{best.length === 1 ? `, ${slotLabel(best[0].slot).day} en tête` : ''}</small></span>
    </button>
  )
}
