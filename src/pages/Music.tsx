// Rétro › Musique : ton artiste, tes sons et tes derniers titres, d'après ton compte ListenBrainz.
import { useState } from 'react'
import { useStore } from '../store'
import { Choice, Empty, Field } from '../components'
import { useMinute, useToday } from '../clock'
import { dayKey, keyToDate, monthLabel, since, timeLabel } from '../dates'
import { connect, listens, monthsOf, MusicError, WEEK, type Play } from '../music'
import { useMusic } from '../useMusic'

const count = (n: number) => n.toLocaleString('fr-FR')
/** Lignes de chaque classement */
const TOP = 5

type View = 'semaine' | 'mois' | 'annee'

export default function Music() {
  const day = useToday(), year = Number(day.slice(0, 4))
  useMinute() // « hier », « 14:02 »
  const [view, setView] = useState<View>('semaine')
  const [setup, setSetup] = useState(false)
  const { acc, tops, waiting, error, retry } = useMusic(view === 'semaine' ? [WEEK] : view === 'mois' ? [day.slice(0, 7)] : monthsOf(year))
  if (!acc || setup) return <Setup close={() => setSetup(false)} />

  const month = monthLabel(keyToDate(`${day.slice(0, 7)}-01`)).split(' ')[0]
  const views: [View, string][] = [['semaine', '7 jours'], ['mois', month.charAt(0).toUpperCase() + month.slice(1)], ['annee', String(year)]]
  const [first, ...others] = tops?.artists ?? []
  return (
    <>
      <Choice options={views} value={view} onChange={setView} />
      {error && <p className="muted" role="status">{error} <button type="button" className="link" onClick={retry}>Réessayer</button></p>}
      {first ? <>
        <section className="music-top">
          <small>{view === 'semaine' ? 'Ton artiste de la semaine' : view === 'mois' ? 'Ton artiste du mois' : `Ton artiste de ${year}`}</small>
          <b>{first[0]}</b>
          <p>{listens(first[1])} sur {count(tops!.plays)}{tops!.artists.length > 1 ? `, parmi ${tops!.artists.length} artistes` : ''}</p>
        </section>
        {others.length > 0 && <>
          <h3>Juste derrière</h3>
          <ol className="rank">{others.slice(0, TOP - 1).map(([name, n], i) => <li key={name}><span className="rank-pos">{i + 2}</span><span className="grow rank-name">{name}</span><strong>{count(n)}</strong></li>)}</ol>
        </>}
        <h3>Tes sons</h3>
        <ol className="rank">{tops!.tracks.slice(0, TOP).map(([title, artist, n], i) => <li key={`${title}\n${artist}`}><span className="rank-pos">{i + 1}</span><span className="grow rank-name">{title}<small className="muted">{artist}</small></span><strong>{count(n)}</strong></li>)}</ol>
        {tops!.last && <>
          <h3>Derniers titres</h3>
          <ul className="rank">{tops!.last.map((p) => <li key={`${p.at}${p.title}`}><span className="grow rank-name">{p.title}<small className="muted">{p.artist}</small></span><small className="muted">{when(p, day)}</small></li>)}</ul>
        </>}
      </> : tops ? <Empty>Aucune écoute reçue {view === 'semaine' ? 'ces sept derniers jours' : view === 'mois' ? 'ce mois-ci' : 'cette année'}. Ouvre l’app qui note tes écoutes, puis laisse quelques heures à ListenBrainz pour les recopier.</Empty>
        : waiting ? <Empty>Lecture de tes écoutes…</Empty> : null}
      <p className="muted">Écoutes lues sur <a href={`https://listenbrainz.org/user/${encodeURIComponent(acc.user)}/`} target="_blank" rel="noreferrer">ListenBrainz</a>{tops ? ` à ${timeLabel(new Date(tops.at).toISOString())}` : ''}.</p>
      <button type="button" className="link" onClick={() => setSetup(true)}>Changer de compte</button>
    </>
  )
}

function when(p: Play, day: string) {
  const d = new Date(p.at * 1000), k = dayKey(d)
  return k === day ? timeLabel(d.toISOString()) : since(k, day)
}

/** Brancher, changer ou débrancher le compte */
function Setup({ close }: { close: () => void }) {
  const { data: { listenbrainz: acc }, update } = useStore()
  const [user, setUser] = useState(acc?.user ?? '')
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({})
  const save = async () => {
    setState({ busy: true })
    try {
      const found = await connect(user)
      update((d) => ({ ...d, listenbrainz: found }))
      close()
    } catch (e) { setState({ error: e instanceof MusicError ? e.message : 'Ça n’a pas marché. Réessaie.' }) }
  }
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), void save())}>
      <h2>{acc ? 'Ton compte ListenBrainz' : 'Branche tes écoutes'}</h2>
      {!acc && <>
        <p>Tes artistes et tes sons les plus écoutés, lus sur ListenBrainz. C’est gratuit, et il recopie ton Last.fm tout seul.</p>
        <ol className="music-steps">
          <li><a href="https://listenbrainz.org/login/musicbrainz/?login_hint=register" target="_blank" rel="noreferrer">Crée ton compte</a>, avec un pseudo sans ton vrai nom : tes écoutes y sont publiques. Confirme ensuite ton e-mail.</li>
          <li>Dans <a href="https://listenbrainz.org/settings/music-services/details/" target="_blank" rel="noreferrer">Connect services</a>, relie ton Last.fm.</li>
          <li>Reviens écrire ton pseudo ListenBrainz ici.</li>
        </ol>
      </>}
      <Field label="Pseudo ListenBrainz"><input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Pseudo ListenBrainz" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} /></Field>
      {state.error && <p className="danger" role="alert">{state.error}</p>}
      <button disabled={!user.trim() || state.busy}>{state.busy ? 'Vérification…' : acc ? 'Enregistrer' : 'Brancher'}</button>
      {acc && <div className="row">
        <button type="button" onClick={close}>Annuler</button>
        <button type="button" className="danger" onClick={() => { update((d) => ({ ...d, listenbrainz: undefined }), 'ListenBrainz débranché'); close() }}>Débrancher</button>
      </div>}
      <p className="muted">Paddock n’envoie à ListenBrainz que ce pseudo.</p>
    </form>
  )
}
