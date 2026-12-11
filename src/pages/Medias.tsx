import { useState } from 'react'
import { uid, useStore } from '../store'
import { Empty } from '../components'
import { today } from '../dates'
import type { Media, MediaKind, MediaStatus } from '../types'

const KINDS: Record<MediaKind, string> = { serie: '📺 Série', film: '🎬 Film', livre: '📖 Livre' }
const STATUS: Record<MediaStatus, string> = { 'a-voir': 'À voir', 'en-cours': 'En cours', termine: 'Terminé' }

export default function Medias() {
  const { data, update } = useStore()
  const [tab, setTab] = useState<MediaStatus>('en-cours')
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<MediaKind>('serie')

  const patch = (id: string, p: Partial<Media>) =>
    update((d) => ({ ...d, medias: d.medias.map((m) => (m.id === id ? { ...m, ...p } : m)) }))
  const add = () => {
    if (!title.trim()) return
    update((d) => ({ ...d, medias: [...d.medias, { id: uid(), kind, title: title.trim(), status: tab }] }))
    setTitle('')
  }
  const list = data.medias
    .filter((m) => m.status === tab)
    .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))

  return (
    <>
      <div className="chips">
        {(Object.keys(STATUS) as MediaStatus[]).map((s) => (
          <button key={s} className={s === tab ? 'on' : ''} onClick={() => setTab(s)}>{STATUS[s]}</button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
        <select value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
          {(Object.keys(KINDS) as MediaKind[]).map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" />
        <button>Ajouter</button>
      </form>
      {list.length ? (
        <ul className="list">
          {list.map((m) => (
            <li key={m.id} className="card media">
              <strong>{KINDS[m.kind]} · {m.title}</strong>
              {m.status === 'en-cours' && (
                <input value={m.progress ?? ''} placeholder="Progression (S2E5, p. 120…)" onChange={(e) => patch(m.id, { progress: e.target.value })} />
              )}
              {m.status === 'termine' && (
                <>
                  <span className="stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} onClick={() => patch(m.id, { rating: n })}>{n <= (m.rating ?? 0) ? '★' : '☆'}</button>
                    ))}
                    {m.finishedAt && <span className="muted"> fini le {m.finishedAt}</span>}
                  </span>
                  <textarea value={m.review ?? ''} placeholder="Ton avis" onChange={(e) => patch(m.id, { review: e.target.value })} />
                </>
              )}
              <div className="row">
                {m.status !== 'en-cours' && m.status !== 'termine' && <button onClick={() => patch(m.id, { status: 'en-cours' })}>Commencer</button>}
                {m.status !== 'termine' && <button onClick={() => patch(m.id, { status: 'termine', finishedAt: today() })}>Terminé ✓</button>}
                <button className="danger" onClick={() => confirm('Supprimer ?') && update((d) => ({ ...d, medias: d.medias.filter((x) => x.id !== m.id) }))}>Supprimer</button>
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
