// À ne pas oublier : papiers, cadeaux, choses à refaire. Une ligne sur l'accueil, la liste au toucher.
import { useStore } from '../../store'
import { useChoreDone } from '../../collections'
import { useNav } from '../../nav'
import { useToday } from '../../clock'
import type { Reminder } from '../../pense'
import { Nudge } from './Nudge'

/** « 📄 Passeport » → l'emoji et le nom */
const split = (title: string) => { const [, icon, name] = title.match(/^(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)\s*(.+)$/u) ?? []; return { icon: icon ?? '🗒️', name: name ?? title } }

export function Reminders({ list }: { list: Reminder[] }) {
  const { data } = useStore()
  const choreDone = useChoreDone()
  const { openSection } = useNav()
  const day = useToday(), [first] = list
  const done = (id: string) => { const c = data.chores.find((x) => x.id === id); if (c) choreDone(c, day) }
  if (list.length === 1 && first.kind !== 'refaire') return <Nudge icon={split(first.title).icon} title={split(first.title).name} detail={first.detail} late={first.late} onClick={() => openSection('pense', first.kind)} />
  return (
    <Nudge icon="🗒️" title={list.length > 1 ? `${list.length} choses à ne pas oublier` : 'À ne pas oublier'} detail={list.map((r) => split(r.title).name).join(', ')}>
      <ul className="tasks">
        {list.map((r) => (
          <li key={r.kind + r.id}>
            <button type="button" className="line" onClick={() => openSection('pense', r.kind)}><span><b>{r.title}</b><small className={r.late ? 'no' : undefined}>{r.detail}</small></span></button>
            {r.kind === 'refaire' && <button type="button" className="do" onClick={() => done(r.id)}>Fait</button>}
          </li>
        ))}
      </ul>
    </Nudge>
  )
}
