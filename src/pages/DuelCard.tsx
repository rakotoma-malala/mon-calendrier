// Défi pronos côté app (section Foot) : ouvrir, envoyer le lien, suivre le classement, fermer.
import { useStore } from '../store'
import { useShare } from '../ShareProvider'
import { today } from '../dates'
import { duelRanking } from '../duel'
import { isSecret } from '../spoil'
import { shareUrl } from '../share'
import { backend } from '../shareClient'
import { sendLink } from '../sendLink'
import { useRemote, useSend } from '../useRemote'
import { DuelTable } from './dispo/DuelTable'

const s = (n: number) => (n > 1 ? 's' : '')

export function DuelCard() {
  const { data } = useStore()
  const { id } = useShare()
  return data.challenge && id ? <Duel key={id} id={id} /> : <Launch />
}

function Launch() {
  const share = useShare()
  const { busy, msg, run } = useSend()
  const open = () => run(async () => (await share.openDuel(today()) ? undefined : 'Aucun match du PSG dans les 30 jours. Reviens à la reprise.'))
  return (
    <section className="card duel">
      <h2>⚔️ Défi pronos</h2>
      <p className="muted">Envoie un lien à tes potes : ils pronostiquent les matchs du PSG contre toi, avec un classement. Ton prono reste caché tant qu’ils n’ont pas joué.{!share.enabled && ' Ça active aussi ton lien de partage (occupé ou libre).'}</p>
      <button type="button" className="add-wide primary" disabled={busy} onClick={() => void open()}>{busy ? 'Ouverture…' : 'Lancer le défi'}</button>
      {msg && <p className="danger" role="alert">{msg}</p>}
    </section>
  )
}

function Duel({ id }: { id: string }) {
  const share = useShare()
  const { data } = useStore()
  const { value: got, error } = useRemote(() => backend.duel(id, ''), share.lastSync)
  const { busy, msg, run } = useSend()
  // Mode sans spoil : un match pas encore vu ne compte pas dans le classement affiché
  const view = got && { ...got, matches: got.matches.map((m) => (isSecret(data.spoil, m, new Date()) ? { ...m, result: null } : m)) }
  const next = view?.matches.find((m) => new Date(m.start) > new Date()), rows = view ? duelRanking(view, share.nickname) : []
  const note = msg ?? (share.duelError && `⚠️ ${share.duelError}`)
  return (
    <section className="card duel">
      <h2>⚔️ Défi pronos</h2>
      {next && <p className="muted">{next.title} : {next.count ? `${next.count} pote${s(next.count)} ${next.count > 1 ? 'ont' : 'a'} joué` : 'personne n’a encore joué'}{next.ready ? '.' : '. Il manque ton prono.'}</p>}
      {rows.length ? <DuelTable rows={rows} />
        : <p className="muted">{view !== undefined ? 'Le classement arrive après le premier match.' : error ? 'Classement illisible pour l’instant.' : 'Lecture du classement…'}</p>}
      {error && <p className="muted" role="status">⚠️ {error}</p>}
      <div className="row">
        <button type="button" className="primary grow" onClick={() => void run(() => sendLink(shareUrl(id, 'defi'), 'Bats-moi aux pronos'))}>Envoyer le lien</button>
        <button type="button" disabled={busy} onClick={() => void run(share.closeDuel)}>Fermer</button>
      </div>
      <small className="muted block">C’est la même clé que ton lien d’agenda : ne l’envoie qu’à des gens qui peuvent voir quand tu es libre.</small>
      {note && <p className="muted" role="status">{note}</p>}
    </section>
  )
}
