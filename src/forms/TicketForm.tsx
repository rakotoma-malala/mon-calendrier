// Billet : accroché à un match ou un événement déjà dans l'agenda, ou avec sa propre date.
import { useState } from 'react'
import { uid, useStore } from '../store'
import { useCollection } from '../collections'
import { useToday } from '../clock'
import { Choice, Field, FormButtons } from '../components'
import { dayKey, daysBetween } from '../dates'
import { isPsg } from '../special'
import { follow, TICKET_KINDS, ticketLink } from '../tickets'
import type { Ticket, TicketKind } from '../types'
import { eventWhen } from './PredictForm'
import { useItemEditor } from '../ItemEditor'
import { ToCalendarLink } from './ToCalendar'
import { TravelField } from './TravelField'

const SHOWN = 6

export function TicketForm({ editing, day: given, onDone }: { editing?: Ticket; /** Jour proposé (page d'un voyage) */ day?: string; onDone: () => void }) {
  const { data, sports } = useStore()
  const col = useCollection('tickets')
  const day = useToday()
  const known = [...sports, ...data.events]
  const [t, setT] = useState<Ticket>(() => editing ? { ...follow(editing, known), travel: editing.travel } : { id: uid(), kind: given ? 'train' : 'match', name: '', day: given ?? day })
  const [touched, setTouched] = useState(false)
  const { create } = useItemEditor()
  const set = (p: Partial<Ticket>) => { setTouched(true); setT((x) => ({ ...x, ...p })) }
  const kind = TICKET_KINDS[t.kind], link = known.find((e) => e.id === t.eventId)
  const soon = (iso: string) => { const n = daysBetween(day, dayKey(new Date(iso))); return n >= 0 && n <= 120 }
  // Matchs du PSG d'abord : c'est là qu'il a des places. Sinon ses événements perso
  const options = (t.kind === 'match' ? sports.filter((e) => e.section === 'foot' && soon(e.start) && isPsg(e.title)) : data.events.filter((e) => e.section === 'sorties' && !e.repeat && soon(e.start))).sort((a, b) => a.start.localeCompare(b.start))
  const text = (k: 'gate' | 'seat' | 'ref' | 'where' | 'note', label: string, placeholder?: string) =>
    <label className="muted">{label}<input value={t[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} placeholder={placeholder} autoCapitalize={k === 'ref' ? 'characters' : undefined} /></label>
  const badLink = !!t.url?.trim() && !ticketLink({ url: t.url.trim() })
  const save = () => {
    const clean = (s?: string) => s?.trim() || undefined
    col.save({ ...t, name: t.name.trim(), where: clean(t.where), gate: clean(t.gate), seat: clean(t.seat), ref: clean(t.ref), url: clean(t.url), note: clean(t.note), eventId: link?.id })
    onDone()
  }
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (t.name.trim() && !badLink) save() }}>
      <h2>🎟️ {editing ? 'Modifier le billet' : 'Nouveau billet'}</h2>
      <Choice<TicketKind> options={(Object.entries(TICKET_KINDS) as [TicketKind, (typeof kind)][]).map(([k, x]) => [k, `${x.icon} ${x.label}`])} value={t.kind} onChange={(k) => set({ kind: k, ...(link ? { eventId: undefined, name: '' } : {}) })} />
      {link ? (
        <div className="linked"><span className="grow"><b>{link.title}</b><small className="muted block">{eventWhen(link)}. Si la date bouge, le billet suit.</small></span><button type="button" className="link" onClick={() => set({ eventId: undefined })}>Changer</button></div>
      ) : <>
        {options.length > 0 && <>
          <span className="muted">Déjà dans ton agenda ?</span>
          <div className="picks">{options.slice(0, SHOWN).map((e) => <button type="button" key={e.id} onClick={() => set({ ...follow({ ...t, eventId: e.id }, known), travel: t.travel, name: e.title })}><b>{e.title}</b><small>{eventWhen(e)}</small></button>)}</div>
        </>}
        <Field label="Nom"><input value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder={t.kind === 'train' || t.kind === 'avion' ? 'Ex. Paris → Lyon' : t.kind === 'concert' ? 'Ex. Orelsan à Bercy' : 'C’est pour quoi ?'} /></Field>
        <label className="muted">Jour<input type="date" value={t.day} onChange={(e) => e.target.value && set({ day: e.target.value })} /></label>
        <div className="duo-fields">
          <label className="muted">{t.kind === 'train' || t.kind === 'avion' ? 'Départ' : 'Début'}<input type="time" value={t.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} /></label>
          <label className="muted">{t.kind === 'train' || t.kind === 'avion' ? 'Arrivée' : 'Fin (facultatif)'}<input type="time" value={t.end ?? ''} onChange={(e) => set({ end: e.target.value || undefined })} /></label>
        </div>
        {text('where', t.kind === 'train' ? 'Gare' : t.kind === 'avion' ? 'Aéroport' : 'Lieu')}
      </>}
      <div className="duo-fields">{text('gate', kind.gate)}{text('seat', kind.seat)}</div>
      {text('ref', 'Numéro de réservation')}
      {(t.time || link) && <TravelField value={t.travel ?? (link && 'travel' in link ? link.travel : undefined)} onChange={(travel) => set({ travel })} start={link && !('allDay' in link && link.allDay) ? link.start : t.time && `${t.day}T${t.time}`} />}
      <label className="muted">Lien du billet<input type="url" inputMode="url" value={t.url ?? ''} onChange={(e) => set({ url: e.target.value })} placeholder="https://…" /></label>
      {badLink && <p className="danger">Colle l’adresse complète, avec https://</p>}
      {text('note', 'Note', 'Ex. arriver 1 h avant')}
      <FormButtons off={!t.name.trim() || badLink} onCancel={onDone} onDelete={editing && (() => { col.remove(editing.id); onDone() })} />
      {editing && !touched && <ToCalendarLink onClick={() => create('iphone', undefined, { event: `ticket-${editing.id}` })} />}
    </form>
  )
}
