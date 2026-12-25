// Haut de l'accueil : la date, la météo et la radio, sur le ciel du moment ou aux couleurs du jour (PSG, course, anniversaire).
import { Radio } from './Radio'
import { Sky, skyOf } from './Sky'
import { WeatherChip } from './WeatherChip'
import { useWeather } from '../../useWeather'
import { specialDay } from '../../special'
import { useStore } from '../../store'
import { useMinute } from '../../clock'
import { keyToDate } from '../../dates'

export function HomeHead({ day }: { day: string }) {
  const { sports } = useStore()
  const { city, weather } = useWeather()
  useMinute()
  const d = keyToDate(day), now = new Date(), special = specialDay(day, sports), sky = skyOf(now, city, weather?.now.code)
  return (
    <header className={`home-head ${special ? `special ${special.kind}` : 'sky'}`} style={special ? undefined : sky.vars}>
      {!special && <Sky {...sky} now={now} />}
      <div className="home-when">
        <h1 className="home-h1">{d.toLocaleDateString('fr-FR', { weekday: 'long' })} <b>{d.getDate()}</b></h1>
        <div className="home-sub"><p className="home-date">{d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p><WeatherChip day={day} /></div>
      </div>
      <Radio day={day} special={special} />
    </header>
  )
}
