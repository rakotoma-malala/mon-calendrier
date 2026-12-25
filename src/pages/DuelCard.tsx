// Défi pronos côté app (section Foot) : ouvrir, envoyer le lien, suivre le classement, fermer.
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../store'
import { useShare } from '../ShareProvider'
import { dayKey } from '../dates'
import { duelMatches, duelRanking, type DuelView } from '../duel'
import { shareUrl } from '../share'
import { backend } from '../shareClient'
import { sendLink } from '../sendLink'
import { DuelTable } from './dispo/DuelTable'

const s = (n: number) => (n > 1 ? 's' : '')

export function DuelCard() {
  const { data, sports, update } = useStore()
  const share = useShare()
  const [view, setView] = useState<DuelView | null>()
  const [msg, setMsg] = useState<string>()
  const [busy, setBusy] = useState(false)
  const id = data.challenge && share.id
  const load = useCallback(() => { if (id) backend.duel(id, '').then(setView, () => {}) }, [id])
  useEffect(() => {
    load()
    const back = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [load, share.lastSync])
  const run = async (fn: () => Promise<string | undefined | void>) => {
    setBusy(true)
    try { setMsg((await fn()) ?? undefined) } catch (e) { setMsg(`⚠️ ${(e as Error).message}`) } finally { setBusy(false) }
  }
  const open = () => run(async () => {
    const since = dayKey(new Date()), matches = duelMatches(sports, data.predictions, since, new Date())
    if (!matches.length) return 'Aucun match du PSG dans les 30 jours. Reviens à la reprise.'
    await backend.setDuel(await share.ensure(), matches)
    update((d) => ({ ...d, challenge: { since } }))
  })
  // Fermer cache la page. « Annuler » la rouvre avec son classement : les pronos des potes sont restés sur le serveur
  const close = () => run(async () => {
    await backend.setDuel(await share.ensure(), [])
    update((d) => ({ ...d, challenge: undefined }), 'Défi fermé')
    setView(undefined)
  })
  if (!data.challenge) return (
    <section className="card duel">
      <h2>⚔️ Défi pronos</h2>
      <p className="muted">Envoie un lien à tes potes : ils pronostiquent les matchs du PSG contre toi, avec un classement. Ton prono reste caché tant qu’ils n’ont pas joué.{!share.enabled && ' Ça active aussi ton lien de partage (occupé ou libre).'}</p>
      <button type="button" className="add-wide primary" disabled={busy} onClick={() => void open()}>{busy ? 'Ouverture…' : 'Lancer le défi'}</button>
      {msg && <p className="danger" role="alert">{msg}</p>}
    </section>
  )
  const next = view?.matches.find((m) => new Date(m.start) > new Date()), rows = view ? duelRanking(view, share.nickname) : []
  return (
    <section className="card duel">
      <h2>⚔️ Défi pronos</h2>
      {next && <p className="muted">{next.title} : {next.count ? `${next.count} pote${s(next.count)} ${next.count > 1 ? 'ont' : 'a'} joué` : 'personne n’a encore joué'}{next.ready ? '.' : '. Il manque ton prono.'}</p>}
      {rows.length ? <DuelTable rows={rows} /> : <p className="muted">Le classement arrive après le premier match.</p>}
      <div className="row">
        <button type="button" className="primary grow" onClick={() => void run(() => sendLink(shareUrl(share.id!, 'defi'), 'Bats-moi aux pronos'))}>Envoyer le lien</button>
        <button type="button" disabled={busy} onClick={() => void close()}>Fermer</button>
      </div>
      <small className="muted block">C’est la même clé que ton lien d’agenda : ne l’envoie qu’à des gens qui peuvent voir quand tu es libre.</small>
      {(msg || share.duelError) && <p className="muted" role="status">{msg ?? `⚠️ ${share.duelError}`}</p>}
    </section>
  )
}
