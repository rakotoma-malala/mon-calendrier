// Séries, films et livres : ce que tu regardes d'abord, ce dont tu attends la suite, à voir, terminé. Le ciné est replié en bas.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useCollection } from '../collections'
import { useStore } from '../store'
import { Empty } from '../components'
import { Icon } from '../icons'
import { addDays, dayKey, keyToDate, mondayOf, until } from '../dates'
import { useDataFile } from '../dataFile'
import { useToday } from '../clock'
import { useNav } from '../nav'
import { CINEMA_TAG, type Media, type MediaKind } from '../types'
import { isBack, nextEpisode, nextSeason, resumeAt, shelfOf, type Shelf } from '../progress'
import { airings, normTitle as norm } from '../episodes'
import { bySequel, finish, sequelLabel } from '../sequels'
import { useSeries } from '../useSeries'

const KINDS: Record<MediaKind, string> = { serie: '📺 Série', film: '🎬 Film', livre: '📖 Livre' }
const SHELVES: [Shelf, string, string][] = [
  ['en-cours', 'En ce moment', 'Ajoute ce que tu es en train de regarder ou de lire.'], ['attente', 'En attente', 'Quand tu finis une série, touche « Saison ou série finie ? », puis « J’attends la suite » : la date s’affiche ici dès qu’elle est annoncée.'],
  ['a-voir', 'À voir', 'Rien de prévu pour l’instant.'], ['termine', 'Terminé', 'Rien de terminé pour l’instant.'],
]

type Entry = [string, string, number, 'f' | 's', number]
const IGNORE = new Set(['le', 'la', 'les', 'l', 'the', 'a', 'de', 'et', 'and', 'of', 'du', 'des'])

/** « Cette semaine · », « Semaine prochaine · », rien au-delà */
function weekLabel(day: string) {
  const week = dayKey(mondayOf(keyToDate(day)))
  const now = mondayOf(new Date())
  return week === dayKey(now) ? 'Cette semaine · ' : week === dayKey(addDays(now, 7)) ? 'Semaine prochaine · ' : ''
}

/** Note et avis */
function Review({ m }: { m: Media }) {
  const { patch } = useCollection('medias')
  return (
    <>
      {m.finishedAt && <small className="muted">Fini le {keyToDate(m.finishedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</small>}
      <span className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} étoile${n > 1 ? 's' : ''}`} aria-pressed={n <= (m.rating ?? 0)} onClick={() => patch(m.id, { rating: n })}>{n <= (m.rating ?? 0) ? '★' : '☆'}</button>
        ))}
      </span>
      <textarea value={m.review ?? ''} placeholder="Ton avis" aria-label={`Ton avis sur ${m.title}`} onChange={(e) => patch(m.id, { review: e.target.value })} />
    </>
  )
}

function Fiche({ m, next }: { m: Media; /** Prochain épisode */ next?: string }) {
  const { patch, remove } = useCollection('medias')
  const { bump, end, resume, forget } = useSeries()
  const day = useToday(), shelf = shelfOf(m), serie = m.kind === 'serie', back = isBack(m, day), again = resumeAt(m)
  return (
    <li className="card media">
      <div className="media-top">
        <strong>{KINDS[m.kind]} · {m.title}{m.year ? <small className="muted"> ({m.year})</small> : null}</strong>
        <button type="button" className="link danger" aria-label={`Supprimer ${m.title}`} onClick={() => remove(m.id)}><Icon name="close" size={18} /></button>
      </div>
      {shelf === 'attente' ? <p className={`sequel${back ? ' back' : ''}`}>{back ? '🍿' : '⏳'} {sequelLabel(m, day)}</p> : next && <small className="muted">📅 {next}</small>}
      {shelf === 'en-cours' && <input value={m.progress ?? ''} aria-label={`Où tu en es : ${m.title}`} placeholder={serie ? 'Où tu en es (S2E5…)' : 'Où tu en es (p. 120…)'} onChange={(e) => patch(m.id, { progress: e.target.value })} />}
      {shelf === 'en-cours' && serie && (
        <>
          <button type="button" className="plus-one" onClick={() => bump(m)}>{m.progress?.trim() ? '+1 épisode' : `Commencer au ${nextEpisode()}`}</button>
          <details key={m.progress}>
            <summary className="muted">Saison ou série finie ?</summary>
            <div className="stack">
              {nextSeason(m.progress) && <button type="button" onClick={() => patch(m.id, { progress: nextSeason(m.progress)! })}>Saison suivante</button>}
              <button type="button" onClick={() => end(m, true)}>J’attends la suite</button>
              <button type="button" onClick={() => end(m)}>Terminé ✓</button>
            </div>
          </details>
        </>
      )}
      {shelf === 'termine' && <Review m={m} />}
      {shelf === 'attente' && <details><summary className="muted">Ma note et mon avis</summary><Review m={m} /></details>}
      {(serie ? shelf !== 'en-cours' : shelf !== 'termine') && <div className="row two">
        {shelf === 'a-voir' && <button type="button" onClick={() => patch(m.id, { status: 'en-cours' })}>Commencer</button>}
        {shelf === 'attente' && <button type="button" className={back ? 'primary' : undefined} onClick={() => resume(m)}>Reprendre{again && again !== m.progress ? ` à ${again}` : ''}</button>}
        {serie && shelf === 'termine' && <button type="button" onClick={() => end(m, true)}>J’attends la suite</button>}
        {(shelf === 'en-cours' || shelf === 'a-voir') && <button type="button" onClick={() => end(m)}>Terminé ✓</button>}
        {shelf === 'attente' && <button type="button" onClick={() => forget(m)}>Je n’attends plus</button>}
      </div>}
    </li>
  )
}

export default function Medias() {
  const { data: entries } = useDataFile<Entry[]>('medias.json')
  const catalog = useMemo(() => (entries ?? []).map((e) => ({ e, n: ` ${norm(e[0])} ${norm(e[1])} ` })), [entries])
  const { data, sports, shows } = useStore()
  const { sub } = useNav()
  const day = useToday()
  const next = useMemo(() => new Map(airings(data.medias, shows, day).reverse().map((a) => [a.media.id, `${a.label}, ${until(a.day, day)}`])), [data.medias, shows, day])
  const { add: addMedia } = useCollection('medias')
  const [tab, setTab] = useState<Shelf>(SHELVES.some(([k]) => k === sub) ? (sub as Shelf) : 'en-cours')
  const [title, setTitle] = useState('')
  const [chosen, setKind] = useState<MediaKind>('serie')
  const waiting = tab === 'attente', kind = waiting ? 'serie' : chosen // seule une série a une suite

  const save = (m: Pick<Media, 'kind' | 'title' | 'year'>) => {
    addMedia(tab === 'attente' ? { ...m, status: 'termine', sequel: finish({ ...m, status: 'termine' }, shows, day, true).sequel } : { ...m, status: tab })
    setTitle('')
  }
  const add = () => { if (title.trim()) save({ kind, title: title.trim() }) }
  const suggestions = useMemo(() => {
    const q = norm(title)
    if (q.length < 2 || kind === 'livre') return []
    const ws = q.split(' ').filter((w) => !IGNORE.has(w))
    const words = ws.length ? ws : q.split(' ')
    const want = kind === 'serie' ? 's' : 'f'
    const hits = catalog.filter((c) => (!waiting || c.e[3] === 's') && words.every((w, i) => (i === words.length - 1 ? c.n.includes(` ${w}`) : c.n.includes(` ${w} `))))
    // Le bon type d'abord, puis le titre qui commence par la recherche, puis la popularité
    const score = (c: { e: Entry; n: string }) => (c.e[3] === want ? 2e6 : 0) + (c.n.startsWith(` ${q}`) ? 1e6 : 0) + c.e[4]
    return hits.sort((a, b) => score(b) - score(a)).slice(0, 8).map((c) => c.e)
  }, [title, kind, catalog, waiting])
  const list = data.medias.filter((m) => shelfOf(m) === tab)
    .sort(waiting ? bySequel(day) : (a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))

  const now = Date.now()
  const films = sports
    .filter((s) => s.tag === CINEMA_TAG && new Date(s.start).getTime() > now - 7 * 86400e3)
    .sort((a, b) => a.start.localeCompare(b.start))
  // Une sortie ciné touchée dans l'agenda : la liste s'ouvre et se montre
  const cine = useRef<HTMLDetailsElement>(null), shown = films.length > 0
  useEffect(() => { if (sub === 'cine' && shown) cine.current?.scrollIntoView({ block: 'start' }) }, [sub, shown])
  const has = (t: string) => data.medias.some((m) => m.title.toLowerCase() === t.toLowerCase())

  return (
    <>
      <div className="seg" role="group" aria-label="Afficher">
        {SHELVES.map(([s, label]) => <button type="button" key={s} className={s === tab ? 'on' : ''} aria-pressed={s === tab} onClick={() => setTab(s)}>{label}</button>)}
      </div>
      <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
        {!waiting && <select aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
          {(Object.keys(KINDS) as MediaKind[]).map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
        </select>}
        <input value={title} aria-label="Titre" onChange={(e) => setTitle(e.target.value)} placeholder={waiting ? 'Titre de la série' : 'Titre'} />
        <button>Ajouter</button>
      </form>
      {suggestions.length > 0 && (
        <ul className="suggest">
          {suggestions.map((e) => (
            <li key={`${e[3]}${e[0]}${e[2]}`}><button type="button" onClick={() => save({ kind: e[3] === 's' ? 'serie' : 'film', title: e[0], year: e[2] || undefined })}>
              {e[3] === 's' ? '📺' : '🎬'} <strong>{e[0]}</strong>
              <small className="muted">{e[2] ? ` · ${e[2]}` : ''}{e[1] ? ` · ${e[1]}` : ''}</small>
            </button></li>
          ))}
        </ul>
      )}
      {list.length ? <ul className="list">{list.map((m) => <Fiche key={m.id} m={m} next={next.get(m.id)} />)}</ul> : <Empty>{SHELVES.find(([s]) => s === tab)![2]}</Empty>}
      {films.length > 0 && (
        <details className="card" open={sub === 'cine'} ref={cine}>
          <summary>🎬 Au cinéma ({films.length})</summary>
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
                      {has(t) ? <span className="muted">✓</span> : <button className="link" onClick={() => addMedia({ kind: 'film', title: t, status: 'a-voir' })}>+ À voir</button>}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </details>
      )}
      {(next.size > 0 || data.medias.some((m) => m.sequel && m.sequel.season)) && <p className="muted">Les dates viennent de <a href="https://www.tvmaze.com" target="_blank" rel="noreferrer">TVmaze</a> : première diffusion, la version française peut arriver plus tard.</p>}
    </>
  )
}
