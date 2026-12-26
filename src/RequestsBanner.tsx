import { useState } from 'react'
import { useShare } from './ShareProvider'
import { clashes, shareUrl, SHARE_LIMITS } from './share'
import { requestHeadline, vipFirst, vipName } from './fun'
import { useAgenda } from './useAgenda'
import { sendLink } from './sendLink'
import { useItemEditor } from './ItemEditor'

const fmt = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

/** Bandeau « 📩 N demandes » : accepter / refuser (pas de notification) */
export function RequestsBanner() {
  const share = useShare()
  const agenda = useAgenda()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string>()
  if (!share.pending.length) return null
  /** Déjà prévu à cette heure-là (un VIP peut demander un créneau pris) */
  const already = (start: string, end: string) => [...new Set(clashes(agenda.items, start, end).map((i) => i.title))].join(', ')
  const act = async (id: string, fn: () => Promise<void>) => {
    setBusy(id)
    try { await fn() } catch (e) { alert((e as Error).message) } finally { setBusy(undefined) }
  }
  return (
    <div className="card">
      <button className="link" onClick={() => setOpen(!open)}>
        📩 {share.pending.length} demande{share.pending.length > 1 ? 's' : ''} de rendez-vous {open ? '▴' : '▾'}
      </button>
      {open && (
        <ul className="tasks">
          {vipFirst(share.pending).map((r) => {
            const plans = already(r.start_at, r.end_at)
            return <li key={r.id} style={{ flexWrap: 'wrap' }}>
              <span className="grow" style={{ flexBasis: '100%' }}>
                <b>{requestHeadline(r.name, r.motif)}</b>{vipName(r.name) && <small className="muted"> · 👑 VIP</small>}{r.edited && <small className="muted"> · ✏️ modifiée</small>}
                <small className="muted" style={{ display: 'block' }}>{fmt(r.start_at)} → {time(r.end_at)}</small>
                {plans && <small style={{ display: 'block' }}>⚠️ Déjà prévu : {plans}</small>}
                {r.message && <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>« {r.message} »</small>}
              </span>
              <button className="primary" disabled={busy === r.id} onClick={() => act(r.id, () => share.accept(r))}>Let’s go 🚀</button>
              <button className="link danger" disabled={busy === r.id} onClick={() => act(r.id, () => share.refuse(r))}>Flemme 😴</button>
            </li>
          })}
        </ul>
      )}
    </div>
  )
}

/** Réglages du partage : créer le lien, le copier, le changer, arrêter */
export function ShareSettings() {
  const share = useShare()
  const { create } = useItemEditor()
  const [msg, setMsg] = useState<string>()
  const run = async (fn: () => Promise<string | undefined | void>, ok: string) => {
    try { setMsg((await fn()) ?? ok) } catch (e) { setMsg(`Erreur : ${(e as Error).message}`) }
  }
  if (!share.enabled) {
    return (
      <div className="card stack">
        <h2>🔗 Partage occupé / libre</h2>
        <small className="muted">Les personnes qui ont le lien voient seulement « occupé », « peut-être » (télétravail) et « libre » sur 4 semaines, sans aucun détail, et peuvent te demander un rendez-vous.</small>
        <button className="primary" onClick={share.enable}>Créer mon lien de partage</button>
      </div>
    )
  }
  const url = shareUrl(share.id!)
  return (
    <div className="card stack">
      <h2>🔗 Mon lien de partage</h2>
      <label>Surnom affiché <input maxLength={SHARE_LIMITS.nickname} value={share.nickname} onChange={(e) => share.setNickname(e.target.value)} /></label>
      <label>Petit mot en haut de la page <input maxLength={SHARE_LIMITS.note} value={share.note} onChange={(e) => share.setNote(e.target.value)} placeholder="ex. Dispo pour un verre, toujours" /></label>
      <input readOnly value={url} onFocus={(e) => e.target.select()} />
      <div className="row">
        <button className="grow" onClick={() => run(() => sendLink(url, 'Mes disponibilités'), '')}>Partager / copier</button>
        <button onClick={() => confirm("L’ancien lien ne marchera plus. Continuer ?") && run(share.rotate, 'Nouveau lien créé')}>Changer</button>
      </div>
      <button onClick={() => create('libre')}>💬 Dire quand je suis libre</button>
      <button className="link danger" onClick={() => confirm('Arrêter le partage ? Le lien ne marchera plus.') && run(share.disable, 'Partage arrêté')}>Arrêter le partage</button>
      <small className="muted">
        {share.error ? `⚠️ ${share.error}` : share.lastSync ? `Créneaux envoyés à ${share.lastSync.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Envoi des créneaux…'}
        {msg ? ` · ${msg}` : ''}
      </small>
      {share.requests.some((r) => r.status !== 'pending') && (
        <details>
          <summary className="muted">Demandes traitées</summary>
          <ul className="tasks">
            {share.requests.filter((r) => r.status !== 'pending').map((r) => (
              <li key={r.id}><span className="grow">{requestHeadline(r.name, r.motif)}<small className="muted" style={{ display: 'block' }}>{fmt(r.start_at)}</small></span>
                {{ accepted: '✅ acceptée', refused: '❌ refusée', cancelled: '🚫 annulée', withdrawn: '↩️ retirée', pending: '' }[r.status]}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
