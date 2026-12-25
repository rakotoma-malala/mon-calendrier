// Billets : la carte du jour J (accueil) et la liste (Pense-bête › Billets).
import { useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useToday } from '../clock'
import { useItemEditor } from '../ItemEditor'
import { Empty, Line } from '../components'
import { keyToDate, until } from '../dates'
import { sortTickets, TICKET_KINDS, ticketDetail, ticketLink } from '../tickets'
import type { Ticket } from '../types'
import { TicketForm } from '../forms/TicketForm'
import { leaveLabel } from '../travel'
import { useScene } from '../decor/Decor'
import type { ObjectId } from '../decor/meshes'
import { Space } from '../decor/Space'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const lastWord = (s: string) => cap(s.split(',').at(-1)!.trim())

/** « 🚗 Pars à 07:29 », tant que ce n'est pas commencé */
const goLabel = (t: Ticket) => { const start = `${t.day}T${t.time}`, l = t.time && new Date(start) > new Date() && leaveLabel({ start, travel: t.travel }); return l ? `🚗 ${l}` : undefined }

const OBJECTS: Partial<Record<Ticket['kind'], ObjectId>> = { match: 'foot', concert: 'medias' }
/** Le billet en grand : porte et place lisibles à bout de bras devant le portique. `hero` : il tient le haut de l'accueil */
export function TicketStub({ t, hero }: { t: Ticket; hero?: boolean }) {
  const day = useToday()
  const { open } = useItemEditor()
  const [copied, setCopied] = useState(false)
  const kind = TICKET_KINDS[t.kind], link = ticketLink(t)
  const go = goLabel(t), start = t.time ? new Date(`${t.day}T${t.time}`).getTime() : 0, word = start > Date.now() ? { until: start } : undefined
  useScene(hero ? { kind: 'objet', object: OBJECTS[t.kind] ?? 'perso', word } : undefined)
  const bits = [[lastWord(kind.gate), t.gate], [lastWord(kind.seat), t.seat], ['Résa', t.ref]].filter((x) => x[1])
  const copy = async () => { try { await navigator.clipboard.writeText(t.ref!); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* refusé : le numéro reste affiché */ } }
  return <>{hero && <Space word={word} />}
    <section className="board billet">
      <div className="billet-in">
        <div className="billet-top">
          <span className="board-kicker">{cap(until(t.day, day))}{t.time ? ` à ${t.time}` : ''}{t.end ? `, jusqu’à ${t.end}` : ''}</span>
          <button type="button" className="link" onClick={() => open(`ticket-${t.id}`)}>Modifier</button>
        </div>
        <strong>{t.name}</strong>
        {t.where && <small>{t.where}</small>}
        {go && <small className="billet-go">{go}</small>}
        {bits.length > 0 && <dl>{bits.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={v!.length > 8 ? 'long' : ''}>{v}</dd></div>)}</dl>}
        {t.note && <small>{t.note}</small>}
        {(link || t.ref) && <div className="billet-acts">
          {link && <a href={link} target="_blank" rel="noreferrer">Ouvrir le billet</a>}
          {t.ref && <button type="button" onClick={() => void copy()}>{copied ? 'Copié ✓' : 'Copier la résa'}</button>}
        </div>}
      </div>
    </section>
  </>
}

export function Tickets({ open }: { open: (f: (close: () => void) => ReactNode) => void }) {
  const { data, sports } = useStore()
  const day = useToday()
  const { next, past } = sortTickets(data.tickets, [...sports, ...data.events], new Date())
  const line = (t: Ticket) => (
    <Line key={t.id} title={`${TICKET_KINDS[t.kind].icon} ${t.name}`} onOpen={() => open((x) => <TicketForm editing={data.tickets.find((y) => y.id === t.id)} onDone={x} />)}
      detail={[`${keyToDate(t.day).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}${t.time ? ` à ${t.time}` : ''}`, t.day >= day && until(t.day, day), goLabel(t), ticketDetail(t)].filter(Boolean).join(' · ')}>
      {ticketLink(t) && <a className="do" href={ticketLink(t)} target="_blank" rel="noreferrer">Ouvrir</a>}
    </Line>
  )
  return <>
    <button className="add-wide" onClick={() => open((x) => <TicketForm onDone={x} />)}>+ Ajouter un billet</button>
    {next.length ? <ul className="tasks">{next.map(line)}</ul> : <Empty>Match, concert, train : note la porte et la place, elles s’affichent en grand sur l’accueil le jour J.</Empty>}
    {past.length > 0 && <details className="card"><summary className="muted">Déjà passés ({past.length})</summary><ul className="tasks">{past.map(line)}</ul></details>}
  </>
}
