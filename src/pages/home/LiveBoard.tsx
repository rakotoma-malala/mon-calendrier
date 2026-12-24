// Panneau du direct : score, minute et buteurs du match du PSG en cours, sinon rien.
import { useEffect, useRef, useState } from 'react'
import { useLivePsg } from '../../useLivePsg'
import { useNav } from '../../nav'
import { pressable } from '../../components'
import { Rain } from '../../Rain'
import type { LiveMatch } from '../../espn'

const KIND: Record<LiveMatch['facts'][number]['kind'], string> = { but: '⚽', pen: '⚽', csc: '⚽', rouge: '🟥' }
const NOTE: Record<LiveMatch['facts'][number]['kind'], string> = { but: '', pen: ' (pen.)', csc: ' (c.s.c.)', rouge: '' }

export function LiveBoard() {
  const { event, live, error } = useLivePsg()
  const { openSection } = useNav()
  const goals = live ? (live.home.us ? live.home : live.away).score : undefined
  const seen = useRef<number>(undefined)
  const [party, setParty] = useState(0)
  useEffect(() => {
    // Seulement un but marqué pendant qu'on regarde, pas ceux d'avant l'ouverture
    if (seen.current !== undefined && goals !== undefined && goals > seen.current) setParty((n) => n + 1)
    seen.current = goals
  }, [goals])
  if (!event || live?.state === 'pre') return null
  const open = () => openSection('foot')
  const on = live?.state === 'in'
  const facts = (us: boolean) => (live?.facts ?? []).filter((f) => f.us === us)
  return (
    <section className="board live" onClick={open} {...pressable(open)}>
      {party > 0 && <Rain key={party} emoji="⚽" />}
      <div className="live-in">
        <p className="board-kicker">{on && <i className="live-dot" aria-hidden="true" />}{live ? (on ? ['En direct', live.clock].filter(Boolean).join(' · ') : live.clock) : 'Coup d’envoi donné'}<span>{event.competition}</span></p>
        {live && live.state !== 'off' ? [live.home, live.away].map((t, i) => (
          <div key={i} className={`live-team${t.us ? ' us' : ''}`}>
            <strong>{t.name}</strong>
            <b>{t.score}{t.pens !== undefined && <small> ({t.pens})</small>}</b>
            {facts(t.us).length > 0 && <small>{facts(t.us).map((f) => `${KIND[f.kind]}\u00a0${f.who} ${f.min}${NOTE[f.kind]}`).join('  ')}</small>}
          </div>
        )) : <strong className="live-title">{event.title}</strong>}
        {error && <p className="live-error">{live ? 'Score peut-être en retard : pas de réponse d’ESPN.' : 'Score indisponible pour l’instant, nouvel essai dans 30 s.'}</p>}
      </div>
    </section>
  )
}
