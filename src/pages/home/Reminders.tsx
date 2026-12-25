// À ne pas oublier : papiers, cadeaux, choses à refaire. Une ligne sur l'accueil, la liste au toucher.
import { useStore } from '../../store'
import { useChoreDone } from '../../collections'
import { useNav } from '../../nav'
import { useToday } from '../../clock'
import type { Reminder } from '../../pense'
import type { IconName } from '../../icons'
import { plain } from '../../sections'
import { Nudge } from './Nudge'

const ICON: Partial<Record<Reminder['kind'], IconName>> = { papiers: 'papier', cadeaux: 'cadeau', envies: 'envie', valises: 'valise' }

export function Reminders({ list }: { list: Reminder[] }) {
  const { data } = useStore()
  const choreDone = useChoreDone()
  const { openSection } = useNav()
  const day = useToday(), [first] = list
  const done = (id: string) => { const c = data.chores.find((x) => x.id === id); if (c) choreDone(c, day) }
  if (list.length === 1 && first.kind !== 'refaire') return <Nudge icon={ICON[first.kind] ?? 'pense'} title={plain(first.title)} detail={first.detail} late={first.late} onClick={() => openSection('pense', first.kind)} />
  return (
    <Nudge icon="pense" title={list.length > 1 ? `${list.length} choses à ne pas oublier` : 'À ne pas oublier'} detail={list.map((r) => plain(r.title)).join(', ')}>
      <ul className="tasks">
        {list.map((r) => (
          <li key={r.kind + r.id}>
            <button type="button" className="line" onClick={() => openSection('pense', r.kind)}><span><b>{plain(r.title)}</b><small className={r.late ? 'no' : undefined}>{r.detail}</small></span></button>
            {r.kind === 'refaire' && <button type="button" className="do" onClick={() => done(r.id)}>Fait</button>}
          </li>
        ))}
      </ul>
    </Nudge>
  )
}
