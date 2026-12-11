import { useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { today } from '../dates'
import type { Game, GameStatus } from '../types'
import Genshin from './Genshin'

const STATUS: Record<GameStatus, string> = { 'a-jouer': 'À jouer', 'en-cours': 'En cours', termine: 'Terminé' }
const PLATFORMS = ['PC', 'PS5', 'Xbox', 'Switch', 'Mobile']

export default function Jeux() {
  const { data, update } = useStore()
  const [genshin, setGenshin] = useState(false)
  const [tab, setTab] = useState<GameStatus>('en-cours')
  const [title, setTitle] = useState('')
  const [platform, setPlatform] = useState('PC')

  if (genshin) return <Genshin back={() => setGenshin(false)} />

  const patch = (id: string, p: Partial<Game>) =>
    update((d) => ({ ...d, games: d.games.map((g) => (g.id === id ? { ...g, ...p } : g)) }))
  const add = () => {
    if (!title.trim()) return
    update((d) => ({ ...d, games: [...d.games, { id: uid(), title: title.trim(), platform, status: tab }] }))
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
                    {g.finishedAt && <span className="muted"> fini le {g.finishedAt}</span>}
                  </span>
                  <textarea value={g.review ?? ''} placeholder="Ton avis" onChange={(e) => patch(g.id, { review: e.target.value })} />
                </>
              )}
              <div className="row">
                {g.status === 'a-jouer' && <button onClick={() => patch(g.id, { status: 'en-cours' })}>Commencer</button>}
                {g.status !== 'termine' && <button onClick={() => patch(g.id, { status: 'termine', finishedAt: today() })}>Terminé ✓</button>}
                <button className="danger" onClick={() => confirm('Supprimer ?') && update((d) => ({ ...d, games: d.games.filter((x) => x.id !== g.id) }))}>Supprimer</button>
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
