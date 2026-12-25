// Un match ou une course, touché n'importe où dans l'app : quand, ton billet, où aller ensuite. En mode sans spoil,
// c'est ici qu'on demande à voir un résultat caché.
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { useItemEditor } from '../ItemEditor'
import { useNav } from '../nav'
import { eventWhen } from './PredictForm'
import { sectionById, titled } from '../sections'
import { detailOf } from '../agenda'
import { spoilOps } from '../spoil'
import { Weekend } from './Weekend'

export function MatchSheet({ id, onDone }: { id: string; onDone: () => void }) {
  const item = useAgenda().items.find((i) => i.id === id)
  const { sports, update } = useStore()
  const { create } = useItemEditor()
  const { openSection } = useNav()
  if (!item) return <><p className="empty">Ce match n’est plus dans ton agenda.</p><button type="button" className="add-wide" onClick={onDone}>Fermer</button></>
  const s = sectionById(item.section), e = sports.find((x) => x.id === (item.of ?? id)), over = item.veiled || !!e?.result, detail = detailOf(item.bits, ['result'])
  return (
    <div className="form">
      <h2>{titled(item)}</h2>
      <p className="muted">{eventWhen(item)}{detail && <><br />{detail}</>}</p>
      {item.veiled ? <button type="button" className="primary" onClick={() => update((d) => spoilOps.reveal(d, [id]))}>🙈 Voir le résultat</button>
        : e?.result && (
          <div className="outcome" role="status">
            {e.podium ? <ol>{e.podium.map((n, i) => <li key={n}><b>{i + 1}</b>{n}</li>)}</ol> : <strong>{e.result}</strong>}
            {e.maps && e.maps.length > 0 && <ul>{e.maps.map(([m, a, b], k) => <li key={k}><span>{m}</span><b>{a}–{b}</b></li>)}</ul>}
          </div>
        )}
      {e && <Weekend race={e} />}
      {!over && <button type="button" className="primary" onClick={() => create('iphone', undefined, { event: id })}>Mettre dans le Calendrier de l’iPhone</button>}
      <button type="button" onClick={() => { onDone(); openSection(item.section) }}>Voir la section {s.label}</button>
    </div>
  )
}
