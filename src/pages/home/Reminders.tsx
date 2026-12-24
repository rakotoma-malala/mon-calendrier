// À ne pas oublier : papiers, cadeaux, choses à refaire. Rien à dire = rien d'affiché.
import { useState } from 'react'
import { useStore } from '../../store'
import { useChoreDone } from '../../collections'
import { useNav } from '../../nav'
import { useToday } from '../../clock'
import { reminders } from '../../pense'

const SHOWN = 2

export function Reminders() {
  const { data } = useStore()
  const choreDone = useChoreDone()
  const { openSection } = useNav()
  const day = useToday()
  const [all, setAll] = useState(false)
  const list = reminders(data, day)
  if (!list.length) return null
  const done = (id: string) => { const c = data.chores.find((x) => x.id === id); if (c) choreDone(c, day) }
  return (
    <section className="reminders">
      <h2 className="fil-day"><span className="fil-date">À ne pas oublier</span></h2>
      <ul className="tasks">
        {list.slice(0, all ? undefined : SHOWN).map((r) => (
          <li key={r.kind + r.id}>
            <button type="button" className="line" onClick={() => openSection('pense', r.kind)}><span><b>{r.title}</b><small className={r.late ? 'no' : undefined}>{r.detail}</small></span></button>
            {r.kind === 'refaire' && <button type="button" className="do" onClick={() => done(r.id)}>Fait</button>}
          </li>
        ))}
        {list.length > SHOWN && !all && <li><button type="button" className="line muted" onClick={() => setAll(true)}>Et {list.length - SHOWN} autre{list.length - SHOWN > 1 ? 's' : ''}</button></li>}
      </ul>
    </section>
  )
}
