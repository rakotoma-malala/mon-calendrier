// Un match ou une course à venir, touché n'importe où dans l'app : quand, ton billet, et où aller ensuite.
import { useAgenda } from '../useAgenda'
import { useItemEditor } from '../ItemEditor'
import { useNav } from '../nav'
import { eventWhen } from './PredictForm'
import { sectionById, titled } from '../sections'

export function MatchSheet({ id, onDone }: { id: string; onDone: () => void }) {
  const item = useAgenda().items.find((i) => i.id === id)
  const { create } = useItemEditor()
  const { openSection } = useNav()
  if (!item) return <><p className="empty">Ce match n’est plus dans ton agenda.</p><button type="button" className="add-wide" onClick={onDone}>Fermer</button></>
  const s = sectionById(item.section)
  return (
    <div className="form">
      <h2>{titled(item)}</h2>
      <p className="muted">{eventWhen(item)}{item.detail && <><br />{item.detail}</>}</p>
      <button type="button" className="primary" onClick={() => create('iphone', undefined, { event: id })}>Mettre dans le Calendrier de l’iPhone</button>
      <button type="button" onClick={() => { onDone(); openSection(item.section) }}>Voir la section {s.label}</button>
    </div>
  )
}
