// La ville : un nom au coin de chaque rue, posé sur l'image (`src/decor`). Sans 3D, la même chose en liste.
import { useDecor } from '../../decor/Decor'
import { lotOf } from '../../decor/scene'
import { useNav } from '../../nav'
import type { Section } from '../../types'

/** Noms trop longs pour leur rue ; partout ailleurs, la section garde le sien */
const SHORT: Partial<Record<Section['id'], string>> = { moto: 'F1 et moto', medias: 'Séries, films', style: 'Sneakers', jeux: 'Jeux', lieux: 'Restos, lieux' }

export function City({ sections }: { sections: Section[] }) {
  const { on, city, press } = useDecor(), { openSection } = useNav()
  if (!on) return <ul className="city-list">{sections.map((s) => <li key={s.id}><button type="button" data-tile={s.id} onClick={() => openSection(s.id)}>{s.label}</button></li>)}</ul>
  return (
    <div className="city">
      {city && <ul className="city-names" style={{ '--u': `${city.unit}px` } as React.CSSProperties}>
        {sections.map((s) => {
          const lot = lotOf(s.id), [x, y] = city.at[lot]
          return (
            <li key={s.id} style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)` }}>
              <button type="button" data-tile={s.id} aria-label={s.label} onPointerDown={() => press(lot)} onClick={() => openSection(s.id)}><span>{SHORT[s.id] ?? s.label}</span></button>
            </li>
          )
        })}
      </ul>}
    </div>
  )
}
