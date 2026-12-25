// Envoyer un élément de l'agenda (événement, match, billet) dans le Calendrier de l'iPhone, avec une alerte.
import { useState } from 'react'
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { Choice } from '../components'
import { rangeLabel } from '../agenda'
import { repeatLabel, findEvent } from '../repeat'
import { alertsFor, calEntry, icsHref, icsOf, pack, type AlertId } from '../ics'
import { sendFile } from '../sendLink'
import { shareUrl } from '../share'

const phone = /iPhone|iPad|iPod/.test(navigator.userAgent)
/** Ouverte depuis l'écran d'accueil : pas de barre Safari, donc pas de fiche « Ajouter au calendrier » directe */
const installed = matchMedia('(display-mode: standalone)').matches

export function ToCalendar({ id, onDone }: { id: string; onDone: () => void }) {
  const { data } = useStore()
  const agenda = useAgenda()
  const event = findEvent(data.events, id)?.event
  const [series, setSeries] = useState<'une' | 'toutes'>('une')
  const e = calEntry(id, agenda.items, data, series === 'toutes')
  const alerts = alertsFor(e ?? {})
  const [alert, setAlert] = useState<AlertId>(alerts[0][0])
  const [msg, setMsg] = useState<string>()
  if (!e) return <><p className="empty">Cet élément n’est plus dans ton agenda.</p><button type="button" className="add-wide" onClick={onDone}>Fermer</button></>
  const ics = icsOf(e, alert), d = new Date(e.start)
  const when = [d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(e.allDay ? {} : { hour: '2-digit', minute: '2-digit' }) }), e.series ? repeatLabel(event!) : e.allDay && e.end ? rangeLabel(e) : ''].filter(Boolean).join(' · ')
  const send = async () => {
    try {
      const sent = await sendFile(new File([ics], 'paddock.ics', { type: 'text/calendar' }))
      if (sent) setMsg(sent === 'envoye' ? 'Envoyé. Vérifie dans ton Calendrier.' : 'Fichier téléchargé : ouvre-le pour l’ajouter.')
    } catch (x) { setMsg(`⚠️ ${(x as Error).message}`) }
  }
  return (
    <div className="form">
      <h2>📅 Calendrier de l’iPhone</h2>
      <div className="linked"><span className="grow"><b>{e.title}</b><small className="muted block">{when}</small></span></div>
      {event?.repeat && <Choice options={[['une', 'Seulement ce jour-là'], ['toutes', 'Toutes les fois']]} value={series} onChange={setSeries} />}
      <span className="muted">Me prévenir</span>
      <Choice<AlertId> options={alerts.map(([k, l]) => [k, l])} value={alert} onChange={setAlert} />
      {phone && !installed ? <a className="as-button primary" href={icsHref(ics)}>Ajouter au Calendrier</a>
        : <button type="button" className="primary" onClick={() => void send()}>Ajouter au Calendrier</button>}
      {phone && installed && <a className="as-button" href={shareUrl(pack({ title: e.title, when, ics }), 'agenda').replace(/^https/, 'x-safari-https')}>Passer par Safari</a>}
      {msg && <p className="muted" role="status">{msg}</p>}
      <p className="muted">{phone && installed && 'Si l’iPhone ne te propose pas « Calendrier », passe par Safari. '}C’est une copie : si tu changes la date dans Paddock, renvoie-la.</p>
    </div>
  )
}

/** Bouton des fiches ; sans effet sur ce qui est en cours de saisie */
export function ToCalendarLink({ onClick }: { onClick: () => void }) {
  return <button type="button" className="link customize" onClick={onClick}>📅 Mettre dans le Calendrier de l’iPhone</button>
}
