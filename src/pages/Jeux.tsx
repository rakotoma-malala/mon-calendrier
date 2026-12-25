import { useState } from 'react'
import { useCollection } from '../collections'
import { useStore } from '../store'
import { Empty, Field, Stars, Tabs } from '../components'
import { today } from '../dates'
import type { Game, GameStatus } from '../types'
import Genshin from './Genshin'
import { StartGame } from '../StartGame'
import { TitleForm } from '../forms/TitleForm'
import { useShare } from '../ShareProvider'
import { fmtReaction, rivals } from '../fun'

const STATUS: Record<GameStatus, string> = { 'a-jouer': 'À jouer', 'en-cours': 'En cours', termine: 'Terminé' }
const PLATFORMS = ['PC', 'PS5', 'Xbox', 'Switch', 'Mobile']

function Fiche({ g }: { g: Game }) {
  const { patch, remove } = useCollection('games')
  const [edit, setEdit] = useState(false)
  if (edit) return <li className="card media"><TitleForm label="Titre du jeu" title={g.title} type={g.platform} types={[...new Set([...PLATFORMS, g.platform])].map((p) => [p, p])} onCancel={() => setEdit(false)} onDelete={() => remove(g.id)} onSave={(title, platform) => { patch(g.id, { title, platform }); setEdit(false) }} /></li>
  return (
    <li className="card media">
      <div className="media-top">
        <strong>🕹️ {g.title} <span className="muted">· {g.platform}</span></strong>
        <button type="button" className="link" aria-label={`Modifier ${g.title}`} onClick={() => setEdit(true)}>Modifier</button>
      </div>
      {g.status === 'en-cours' && (
        <Field label="Progression"><input value={g.progress ?? ''} placeholder="Progression (chapitre, heures…)" onChange={(e) => patch(g.id, { progress: e.target.value })} /></Field>
      )}
      {g.status === 'termine' && (
        <>
          {g.finishedAt && <small className="muted">fini le {new Date(`${g.finishedAt}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</small>}
          <Stars value={g.rating} onChange={(rating) => patch(g.id, { rating })} />
          <Field label="Ton avis"><textarea value={g.review ?? ''} placeholder="Ton avis" onChange={(e) => patch(g.id, { review: e.target.value })} /></Field>
        </>
      )}
      {g.status !== 'termine' && <div className="row two">
        {g.status === 'a-jouer' && <button onClick={() => patch(g.id, { status: 'en-cours' })}>Commencer</button>}
        <button onClick={() => patch(g.id, { status: 'termine', finishedAt: today() })}>Terminé ✓</button>
      </div>}
    </li>
  )
}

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

  const { add: addGame } = games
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
      <Tabs options={Object.entries(STATUS) as [GameStatus, string][]} value={tab} onChange={setTab} />
      <form className="adder" onSubmit={(e) => (e.preventDefault(), add())}>
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du jeu" />
        <button>Ajouter</button>
      </form>
      {list.length ? (
        <ul className="list">
          {list.map((g) => <Fiche key={g.id} g={g} />)}
        </ul>
      ) : (
        <Empty>Rien ici pour l'instant.</Empty>
      )}
    </>
  )
}
