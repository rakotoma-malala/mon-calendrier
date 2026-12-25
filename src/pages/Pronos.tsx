// Pronos : le prochain à donner, le bilan et l'historique, en haut des sections Foot et Sport auto/moto.
// Sur l'accueil (`PronoCard`) : seulement la veille ou le jour même, puis le verdict.
import { useStore } from '../store'
import { useItemEditor } from '../ItemEditor'
import { useNav } from '../nav'
import { useMinute } from '../clock'
import { dayKey, until } from '../dates'
import { DuelCard } from './DuelCard'
import { nextToPredict, tally, usePredictions, verdict } from '../predictions'
import { eventWhen, teams } from '../forms/PredictForm'
import type { Outcome, Prediction } from '../types'

const last = (name: string) => name.split(' ').slice(1).join(' ') || name
/** « 2–1 » ou « Verstappen, Norris, Leclerc » */
const said = (o: Outcome) => (o.score ? o.score.join('–') : (o.podium ?? []).map(last).join(', '))
const pts = (n: number) => `${n > 0 ? '+' : ''}${n} point${n > 1 ? 's' : ''}`

export function Pronos({ section }: { section: 'foot' | 'moto' }) {
  const { data, sports } = useStore()
  const { create } = useItemEditor()
  const { list, of } = usePredictions()
  useMinute()
  const kind = section === 'foot' ? 'psg' : 'gp'
  const mine = list.filter((p) => p.kind === kind).sort((a, b) => b.start.localeCompare(a.start))
  const done = mine.filter((p) => p.result), all = tally(list)
  const now = new Date(), next = nextToPredict(sports, now, 21 * 24, section), given = next && of(next.id)
  const waiting = mine.filter((p) => !p.result && p.id !== next?.id && new Date(p.start) <= now)
  const duel = section === 'foot' && (!!next || !!data.challenge) && <DuelCard />
  if (!next && !mine.length) return duel || null
  const row = (p: Prediction) => {
    const v = verdict(p)
    return <li key={p.id}><span className="grow">{p.title}<small className="muted block">Toi : {said(p)}{p.result && ` · Résultat : ${said(p.result)}`}</small></span>{v ? <b className={v.points ? 'pos' : 'muted'}>{pts(v.points)}</b> : <span className="muted">En attente</span>}</li>
  }
  return (
    <>
    <section className="card prono">
      <h2>🔮 Mes pronos</h2>
      {next && (
        <div className="prono-next">
          <span className="grow"><b>{next.title}</b><small className="muted block">{given ? `Ton prono : ${said(given)}` : eventWhen(next)}</small></span>
          <button type="button" className={given ? undefined : 'primary'} onClick={() => create('prono', undefined, { event: next.id })}>{given ? 'Changer' : 'Pronostiquer'}</button>
        </div>
      )}
      {all.played > 0 && <p className="prono-tally"><b>{all.points} point{all.points > 1 ? 's' : ''}</b> en {all.played} prono{all.played > 1 ? 's' : ''}{all.title ? `. Verdict : ${all.title.toLowerCase()}.` : ', PSG et F1 confondus. Verdict à partir de 3.'}</p>}
      {(done.length > 0 || waiting.length > 0) && <details><summary className="muted">Historique ({done.length + waiting.length})</summary><ul className="tasks">{[...waiting, ...done].map(row)}</ul></details>}
    </section>
    {duel}
    </>
  )
}

export function PronoCard() {
  const { sports } = useStore()
  const { create } = useItemEditor()
  const { openSection } = useNav()
  const { list, of } = usePredictions()
  useMinute()
  const now = new Date(), day = dayKey(now)
  const fresh = list.filter((p) => p.result && now.getTime() - new Date(p.start).getTime() < 36 * 3600e3).sort((a, b) => b.start.localeCompare(a.start))[0], v = fresh && verdict(fresh)
  const next = nextToPredict(sports, now, 36)
  if (next && !of(next.id)) {
    const d = new Date(next.start), when = until(dayKey(d), day), [a, b] = teams(next.title)
    return (
      <section className="card prono prono-next">
        <span className="grow"><b>🔮 {next.section === 'foot' ? `${a} – ${b}` : `${next.title}, ton podium ?`}</b><small className="muted block">{when.charAt(0).toUpperCase() + when.slice(1)} à {d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small></span>
        <button type="button" className="primary" onClick={() => create('prono', undefined, { event: next.id })}>Pronostiquer</button>
      </section>
    )
  }
  if (!fresh || !v) return null
  return (
    <button type="button" className="card prono prono-next verdict" onClick={() => openSection(fresh.kind === 'psg' ? 'foot' : 'moto')}>
      <span className="grow"><b>{v.points === v.max ? '🎯' : v.points ? '👌' : '🙈'} {v.label}</b><small className="muted block">{fresh.title} : {said(fresh.result!)}. Ton prono : {said(fresh)}</small></span>
      <b className={v.points ? 'pos' : 'muted'}>{pts(v.points)}</b>
    </button>
  )
}
