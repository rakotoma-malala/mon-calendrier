import { useState } from 'react'
import { useCollection } from '../collections'
import { useStore } from '../store'
import { Empty } from '../components'
import { today } from '../dates'
import type { GameStatus } from '../types'
import Genshin from './Genshin'
import { StartGame } from '../StartGame'
import { useShare } from '../ShareProvider'
import { fmtReaction, rivals } from '../fun'

const STATUS: Record<GameStatus, string> = { 'a-jouer': 'À jouer', 'en-cours': 'En cours', termine: 'Terminé' }
const PLATFORMS = ['PC', 'PS5', 'Xbox', 'Switch', 'Mobile']

export default function Jeux() {
  const { data, update } = useStore()
  const share = useShare()
  const [start, setStart] = useState(false)
  const games = useCollection('games')
  const [genshin, setGenshin] = useState(false)
  const [tab, setTab] = useState<GameStatus>('en-cours')
  const [title, setTitle] = useState('')
  const [platform, setPlatform] = useState('PC')

  // Records reçus dans les petits mots : demandes en cours et RDV acceptés (« RDV · Sam · … »)
  const times = rivals([...share.requests, ...data.events.filter((e) => e.rdv).map((e) => ({ name: e.title.split(' · ')[1] ?? '?', message: e.note }))])
  const best = data.reaction
  /** Le plus proche devant toi, sinon le premier derrière */
  const rival = [...times].reverse().find((t) => best === undefined || t.ms < best) ?? times[0]

  if (genshin) return <Genshin back={() => setGenshin(false)} />

  const { patch, add: addGame, remove } = games
  const add = () => {
    if (!title.trim()) return
    addGame({ title: title.trim(), platform, status: tab })
    setTitle('')
  }
  const list = data.games
    .filter((g) => g.status === tab)
    .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))

  return (
    <>
      <button className="genshin-entry" onClick={() => setGenshin(true)}>
        <span>✨ Genshin Impact</span>
        <small>Priorités du jour, ton compte, builds</small>
        <span className="chev">›</span>
      </button>
      <button className="genshin-entry start-entry" onClick={() => setStart(true)}>
        <span>🚦 Départ arrêté</span>
        <small>{[best ? `Ton record : ${fmtReaction(best)}` : 'Cinq feux, un réflexe', rival && (best && best < rival.ms ? `devant ${rival.name}` : `à battre : ${rival.name}, ${fmtReaction(rival.ms)}`)].filter(Boolean).join(' · ')}</small>
        <span className="chev">›</span>
      </button>
      {times.length > 1 && (
        <details className="card">
          <summary>🏆 Classement des départs</summary>
          <ul className="tasks">{[...times, ...(best ? [{ name: 'Toi', ms: best }] : [])].sort((a, b) => a.ms - b.ms).map((t, i) => <li key={t.name + i}><b>P{i + 1}</b><span className="grow">{t.name}</span>{fmtReaction(t.ms)}</li>)}</ul>
        </details>
      )}
      {start && <StartGame best={best} rival={rival} onClose={() => setStart(false)} onResult={(ms) => update((d) => ({ ...d, reaction: Math.min(ms, d.reaction ?? Infinity) }))} />}
      <div className="chips">
        {(Object.keys(STATUS) as GameStatus[]).map((s) => (
          <button key={s} className={s === tab ? 'on' : ''} onClick={() => setTab(s)}>{STATUS[s]}</button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du jeu" />
        <button>Ajouter</button>
      </form>
      {list.length ? (
        <ul className="list">
          {list.map((g) => (
            <li key={g.id} className="card media">
              <strong>🕹️ {g.title} <span className="muted">· {g.platform}</span></strong>
              {g.status === 'en-cours' && (
                <input value={g.progress ?? ''} placeholder="Progression (chapitre, heures…)" onChange={(e) => patch(g.id, { progress: e.target.value })} />
              )}
              {g.status === 'termine' && (
                <>
                  <span className="stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} onClick={() => patch(g.id, { rating: n })}>{n <= (g.rating ?? 0) ? '★' : '☆'}</button>
                    ))}
                    {g.finishedAt && <span className="muted"> fini le {new Date(`${g.finishedAt}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
                  </span>
                  <textarea value={g.review ?? ''} placeholder="Ton avis" onChange={(e) => patch(g.id, { review: e.target.value })} />
                </>
              )}
              <div className="row">
                {g.status === 'a-jouer' && <button onClick={() => patch(g.id, { status: 'en-cours' })}>Commencer</button>}
                {g.status !== 'termine' && <button onClick={() => patch(g.id, { status: 'termine', finishedAt: today() })}>Terminé ✓</button>}
                <button className="danger" onClick={() => remove(g.id)}>Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Rien ici pour l'instant.</Empty>
      )}
    </>
  )
}
