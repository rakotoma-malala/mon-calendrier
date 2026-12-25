// Haut de l'accueil : la date, la météo, et une phrase sur la journée.
import { Radio } from './Radio'
import { WeatherChip } from './WeatherChip'
import { specialDay } from '../../special'
import { useStore } from '../../store'
import { keyToDate } from '../../dates'

export function HomeHead({ day }: { day: string }) {
  const { sports } = useStore()
  const d = keyToDate(day)
  return (
    <header className="home-head">
      <h1 className="home-h1">{d.toLocaleDateString('fr-FR', { weekday: 'long' })} <b>{d.getDate()}</b></h1>
      <div className="home-sub"><p className="home-date">{d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p><WeatherChip day={day} /></div>
      <Radio day={day} special={specialDay(day, sports)} />
    </header>
  )
}
