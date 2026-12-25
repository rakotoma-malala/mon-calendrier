// Ta série du moment, avec « +1 épisode » ; une suite attendue qui vient de sortir, avec « Reprendre ».
import { useNav } from '../../nav'
import { useToday } from '../../clock'
import { sequelLabel } from '../../sequels'
import { useSeries } from '../../useSeries'
import type { Media } from '../../types'
import { Nudge } from './Nudge'

const where = (m: Media) => (m.progress?.trim() ? `Tu en es à ${m.progress.trim()}` : 'Pas encore commencée')

export function SeriesCard({ back, watching = [] }: { back?: Media; watching?: Media[] }) {
  const { openSection } = useNav()
  const { bump, resume } = useSeries()
  const day = useToday(), [first] = watching
  const plus = (m: Media) => <button type="button" className="do" aria-label={`+1 épisode : ${m.title}`} onClick={() => bump(m)}>+1 épisode</button>
  if (back) return <Nudge icon="reprendre" title={back.title} detail={sequelLabel(back, day)} onClick={() => openSection('medias', 'attente')} action={<button type="button" className="do" aria-label={`Reprendre ${back.title}`} onClick={() => resume(back)}>Reprendre</button>} />
  if (watching.length === 1) return <Nudge icon="medias" title={first.title} detail={where(first)} onClick={() => openSection('medias', 'en-cours')} action={plus(first)} />
  return (
    <Nudge icon="medias" title={`${watching.length} séries en cours`} detail={watching.map((m) => m.title).join(', ')}>
      <ul className="tasks">
        {watching.map((m) => (
          <li key={m.id}>
            <button type="button" className="line" onClick={() => openSection('medias', 'en-cours')}><span><b>{m.title}</b><small>{where(m)}</small></span></button>
            {plus(m)}
          </li>
        ))}
      </ul>
    </Nudge>
  )
}
