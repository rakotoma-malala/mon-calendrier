// Compte à rebours : un événement perso coché, et les jours qui restent.
import { useItemEditor } from '../../ItemEditor'
import type { UserEvent } from '../../types'
import { dayName } from './shared'
import { Nudge } from './Nudge'
import { Rolling } from '../../Rolling'

export function Countdown({ event: e, left }: { event: UserEvent; left: number }) {
  const { open } = useItemEditor()
  return <Nudge icon="compte" title={e.title} detail={dayName(new Date(e.start))} onClick={() => open(e.id)}
    end={<b className="nudge-left">{left ? <Rolling>{`J-${left}`}</Rolling> : 'Jour J'}</b>} />
}
