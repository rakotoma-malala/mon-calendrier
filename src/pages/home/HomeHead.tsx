// Haut de l'accueil : la date, le temps qu'il fait et la radio, sur le ciel du moment (`src/decor`).
import { Radio } from './Radio'
import { WeatherChip } from './WeatherChip'
import { specialDay } from '../../special'
import { useStore } from '../../store'
import { keyToDate } from '../../dates'
import { useItemEditor } from '../../ItemEditor'

export function HomeHead({ day }: { day: string }) {
  const { sports } = useStore()
  const { create } = useItemEditor()
  const d = keyToDate(day)
  return (
    <header className="home-head haut">
      <div className="top">
        <h1>{d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}</h1>
        <button type="button" className="top-act" onClick={() => create('plus')}>Ajouter</button>
      </div>
      <p className="home-sub"><span className="home-date">{d.toLocaleDateString('fr-FR', { month: 'long' })}</span><WeatherChip day={day} /></p>
      <Radio day={day} special={specialDay(day, sports)} />
    </header>
  )
}
