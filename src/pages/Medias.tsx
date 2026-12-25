import { useMemo, useState } from 'react'
import { useCollection } from '../collections'
import { useStore } from '../store'
import { Empty } from '../components'
import { addDays, dayKey, keyToDate, mondayOf, today, until } from '../dates'
import { useDataFile } from '../dataFile'
import { useToday } from '../clock'
import type { MediaKind, MediaStatus } from '../types'
import { nextEpisode, nextSeason } from '../progress'
import { airings, normTitle as norm } from '../episodes'

const KINDS: Record<MediaKind, string> = { serie: '📺 Série', film: '🎬 Film', livre: '📖 Livre' }
const STATUS: Record<MediaStatus, string> = { 'a-voir': 'À voir', 'en-cours': 'En cours', termine: 'Terminé' }

type Entry = [string, string, number, 'f' | 's', number]
const IGNORE = new Set(['le', 'la', 'les', 'l', 'the', 'a', 'de', 'et', 'and', 'of', 'du', 'des'])

/** « Cette semaine · », « Semaine prochaine · », rien au-delà */
function weekLabel(day: string) {
  const week = dayKey(mondayOf(keyToDate(day)))
  const now = mondayOf(new Date())
  return week === dayKey(now) ? 'Cette semaine · ' : week === dayKey(addDays(now, 7)) ? 'Semaine prochaine · ' : ''
}

export default function Medias() {
  const { data: entries } = useDataFile<Entry[]>('medias.json')
  const catalog = useMemo(() => (entries ?? []).map((e) => ({ e, n: ` ${norm(e[0])} ${norm(e[1])} ` })), [entries])
  const { data, sports, shows } = useStore()
  const day = useToday()
  const next = useMemo(() => new Map(airings(data.medias, shows, day).reverse().map((a) => [a.media.id, a])), [data.medias, shows, day])
  const medias = useCollection('medias')
  const [tab, setTab] = useState<MediaStatus>('en-cours')
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<MediaKind>('serie')

  const { patch, add: addMedia, remove } = medias
  const add = () => {
    if (!title.trim()) return
    addMedia({ kind, title: title.trim(), status: tab })
    setTitle('')
  }
  const pick = (e: Entry) => {
    const k: MediaKind = e[3] === 's' ? 'serie' : 'film'
    addMedia({ kind: k, title: e[0], year: e[2] || undefined, status: tab })
    setTitle('')
  }
  const suggestions = useMemo(() => {
    const q = norm(title)
    if (q.length < 2 || kind === 'livre') return []
    const ws = q.split(' ').filter((w) => !IGNORE.has(w))
    const words = ws.length ? ws : q.split(' ')
    const want = kind === 'serie' ? 's' : 'f'
    const hits = catalog.filter((c) => words.every((w, i) => (i === words.length - 1 ? c.n.includes(` ${w}`) : c.n.includes(` ${w} `))))
    // Le bon type d'abord, puis le titre qui commence par la recherche, puis la popularité
    const score = (c: { e: Entry; n: string }) => (c.e[3] === want ? 2e6 : 0) + (c.n.startsWith(` ${q}`) ? 1e6 : 0) + c.e[4]
    return hits.sort((a, b) => score(b) - score(a)).slice(0, 8).map((c) => c.e)
  }, [title, kind, catalog])
  const list = data.medias
    .filter((m) => m.status === tab)
    .sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))

  const now = Date.now()
  const films = sports
    .filter((s) => s.tag === 'Cinéma' && new Date(s.start).getTime() > now - 7 * 86400e3)
    .sort((a, b) => a.start.localeCompare(b.start))
  const has = (t: string) => data.medias.some((m) => m.title.toLowerCase() === t.toLowerCase())
  const addFilm = (t: string) =>
    addMedia({ kind: 'film', title: t, status: 'a-voir' })

  return (
    <>
      {films.length > 0 && (
        <section className="card">
          <h2>🎬 Au cinéma</h2>
          {[...new Set(films.map((f) => f.start.slice(0, 10)))].map((wed) => (
            <div key={wed}>
              <h3 className="cine-week">
                {weekLabel(wed)}sortie le{' '}
                {new Date(`${wed}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
              </h3>
              <ul className="tasks">
                {films.filter((f) => f.start.startsWith(wed)).map((f) => {
                  const t = f.title.replace(/^🎬\s*/, '')
                  return (
                    <li key={f.id}>
                      <span className="grow">{t}</span>
                      {has(t) ? <span className="muted">✓</span> : <button className="link" onClick={() => addFilm(t)}>+ À voir</button>}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
      )}
      <div className="chips">
        {(Object.keys(STATUS) as MediaStatus[]).map((s) => (
          <button key={s} className={s === tab ? 'on' : ''} onClick={() => setTab(s)}>{STATUS[s]}</button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
        <select value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
          {(Object.keys(KINDS) as MediaKind[]).map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'livre' ? 'Titre' : 'Titre (recherche dans le catalogue)'} />
        <button>Ajouter</button>
      </form>
      {suggestions.length > 0 && (
        <ul className="suggest">
          {suggestions.map((e) => (
            <li key={`${e[3]}${e[0]}${e[2]}`}><button type="button" onClick={() => pick(e)}>
              {e[3] === 's' ? '📺' : '🎬'} <strong>{e[0]}</strong>
              <small className="muted">{e[2] ? ` · ${e[2]}` : ''}{e[1] ? ` · ${e[1]}` : ''}</small>
            </button></li>
          ))}
        </ul>
      )}
      {list.length ? (
        <ul className="list">
          {list.map((m) => (
            <li key={m.id} className="card media">
              <strong>{KINDS[m.kind]} · {m.title}{m.year ? <small className="muted"> ({m.year})</small> : null}</strong>
              {next.has(m.id) && <small className="muted">📅 {next.get(m.id)!.label}, {until(next.get(m.id)!.day, day)}</small>}
              {m.status === 'en-cours' && (
                <input value={m.progress ?? ''} placeholder="Progression (S2E5, p. 120…)" onChange={(e) => patch(m.id, { progress: e.target.value })} />
              )}
              {m.status === 'en-cours' && m.kind === 'serie' && (
                <div className="row">
                  <button type="button" className="grow plus-one" onClick={() => patch(m.id, { progress: nextEpisode(m.progress) })}>{m.progress?.trim() ? '+1 épisode' : 'Commencer au S1E1'}</button>
                  {nextSeason(m.progress) && <button type="button" onClick={() => patch(m.id, { progress: nextSeason(m.progress)! })}>Saison suivante</button>}
                </div>
              )}
              {m.status === 'termine' && (
                <>
                  <span className="stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} onClick={() => patch(m.id, { rating: n })}>{n <= (m.rating ?? 0) ? '★' : '☆'}</button>
                    ))}
                    {m.finishedAt && <span className="muted"> fini le {keyToDate(m.finishedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
                  </span>
                  <textarea value={m.review ?? ''} placeholder="Ton avis" onChange={(e) => patch(m.id, { review: e.target.value })} />
                </>
              )}
              <div className="row">
                {m.status !== 'en-cours' && m.status !== 'termine' && <button onClick={() => patch(m.id, { status: 'en-cours' })}>Commencer</button>}
                {m.status !== 'termine' && <button onClick={() => patch(m.id, { status: 'termine', finishedAt: today() })}>Terminé ✓</button>}
                <button className="danger" onClick={() => remove(m.id)}>Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Rien ici pour l'instant.</Empty>
      )}
      {next.size > 0 && <p className="muted">Les dates viennent de <a href="https://www.tvmaze.com" target="_blank" rel="noreferrer">TVmaze</a> : première diffusion, la version française peut arriver plus tard.</p>}
    </>
  )
}
