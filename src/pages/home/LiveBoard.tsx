// Panneau du direct : score, minute et buteurs du match du PSG, ou classement du Grand Prix en cours.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLive } from '../../useLive'
import { useStore } from '../../store'
import { useNav } from '../../nav'
import { pressable } from '../../components'
import { Rain } from '../../Rain'
import { useScene } from '../../decor/Decor'
import { Space } from '../../decor/Space'
import { spoilOps } from '../../spoil'
import type { LiveMatch, LiveRace } from '../../espn'
import type { SportEvent } from '../../types'

const KIND: Record<LiveMatch['facts'][number]['kind'], string> = { but: '⚽', pen: '⚽', csc: '⚽', rouge: '🟥' }
const NOTE: Record<LiveMatch['facts'][number]['kind'], string> = { but: '', pen: ' (pen.)', csc: ' (c.s.c.)', rouge: '' }
const SHOWN = 10

/** `hero` : le direct tient tout le haut de l'accueil, le score en très grand (jamais avant que tu l'aies demandé, en mode sans spoil) */
export function LiveBoard({ event, hero }: { event: SportEvent; hero?: boolean }) {
  const { secret, match, race, error } = useLive(event)
  const { update } = useStore()
  const { openSection } = useNav()
  const known = !secret && (match && (match.state === 'in' || match.state === 'post') ? `${match.home.score}–${match.away.score}` : race?.state === 'in' || race?.state === 'post' ? race.rows[0]?.short : undefined) || undefined
  useScene(hero ? { kind: 'objet', object: event.section, word: known } : undefined)
  const space = hero && <Space word={known} />
  if (secret) return <>{space}
    <section className={`board live hush ${event.section}`}>
      <div className="live-in">
        <p className="board-kicker">Sans spoil<span>{event.competition}</span></p>
        <strong className="live-title">{event.title}</strong>
        <p className="hush-line"><span>C’est commencé, et je ne dis rien.</span><button type="button" onClick={() => update((d) => spoilOps.reveal(d, [event.id]))}>Voir quand même</button></p>
      </div>
    </section>
  </>
  const live = match ?? race
  if (live?.state === 'pre' && !hero) return null
  const on = live?.state === 'in', open = () => openSection(event.section)
  const status = match ? (on ? ['En direct', match.clock].filter(Boolean).join(' · ') : match.clock)
    : race ? (on ? ['En direct', race.lap && `tour ${race.lap}`].filter(Boolean).join(' · ') : race.state === 'off' ? 'Reporté' : 'Arrivée')
    : event.section === 'foot' ? 'Coup d’envoi donné' : 'Feux éteints'
  return <>{space}
    <section className={`board live ${event.section}`} onClick={open} {...pressable(open)}>
      {match && <Goals match={match} />}
      <div className="live-in">
        <p className="board-kicker">{on && <i className="live-dot" aria-hidden="true" />}{status}<span>{event.competition}</span></p>
        {match && match.state !== 'off' ? <Match m={match} /> : <strong className="live-title">{event.title}</strong>}
        {race && race.state !== 'off' && race.rows.length > 0 && <Race id={event.id} race={race} />}
        {error && <p className="live-error">{live ? 'Peut-être en retard : pas de réponse d’ESPN.' : 'Direct indisponible pour l’instant, nouvel essai dans 30 s.'}</p>}
      </div>
    </section>
  </>
}

/** Pluie de ballons : seulement un but marqué pendant qu'on regarde, pas ceux d'avant l'ouverture */
function Goals({ match }: { match: LiveMatch }) {
  const goals = (match.home.us ? match.home : match.away).score
  const seen = useRef(goals)
  const [party, setParty] = useState(0)
  useEffect(() => {
    if (goals > seen.current) setParty((n) => n + 1)
    seen.current = goals
  }, [goals])
  return party > 0 && <Rain key={party} emoji="⚽" />
}

function Match({ m }: { m: LiveMatch }): ReactNode {
  const facts = (us: boolean) => m.facts.filter((f) => f.us === us)
  return [m.home, m.away].map((t, i) => (
    <div key={i} className={`live-team${t.us ? ' us' : ''}`}>
      <strong>{t.name}</strong>
      <b>{t.score}{t.pens !== undefined && <small> ({t.pens})</small>}</b>
      {facts(t.us).length > 0 && <small>{facts(t.us).map((f) => `${KIND[f.kind]}\u00a0${f.who} ${f.min}${NOTE[f.kind]}`).join('  ')}</small>}
    </div>
  ))
}

/** Les 10 premiers, et ton podium pronostiqué pour comparer */
function Race({ id, race }: { id: string; race: LiveRace }) {
  const { data } = useStore()
  const pick = data.predictions.find((p) => p.id === id)?.podium
  return (
    <>
      <ol className="live-grid">{race.rows.slice(0, SHOWN).map((r) => <li key={r.pos} className={r.pos <= 3 ? 'top' : ''}><b>{r.pos}</b>{r.short}</li>)}</ol>
      {pick && <p className="live-pick">🔮 Ton podium : {pick.map((n) => n.split(' ').slice(1).join(' ') || n).join(', ')}</p>}
    </>
  )
}
