// Vue « Cartes » : un événement à la une, puis une tuile par section (ce qu'elle dit : `tileOf`).
import { useStore } from '../../store'
import { NextUp } from './NextUp'
import { useAgenda } from '../../useAgenda'
import { shownSections } from '../../sections'
import { tileOf } from '../../tiles'
import { useMinute } from '../../clock'
import { useNav } from '../../nav'

export default function Cartes() {
  const { data } = useStore()
  const agenda = useAgenda()
  useMinute()
  const { openSection } = useNav()
  const now = new Date()

  return (
    <div className="cartes">
      <NextUp />
      <div className="tiles">
        {shownSections(data.layout).map((s, n) => {
          const t = tileOf(s.id, { data, agenda, now })
          return (
            <button key={s.id} className="tile enter" onClick={() => openSection(s.id)} style={{ animationDelay: `${n * 35}ms`, '--c': s.color } as React.CSSProperties}>
              <span className="tile-head"><i aria-hidden="true">{s.emoji}</i>{s.label}</span>
              <span className={`tile-main${t.empty ? ' muted' : ''}`}>{t.main}{t.small !== undefined && <small>{t.small}</small>}</span>
              {t.progress !== undefined && <span className="bar"><i style={{ width: `${t.progress * 100}%` }} /></span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
