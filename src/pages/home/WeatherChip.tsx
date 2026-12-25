// Le temps qu'il fait, à côté de la date ; toucher ouvre le détail (ou le choix de la ville).
import { useWeather } from '../../useWeather'
import { useItemEditor } from '../../ItemEditor'
import { rainToday, sky } from '../../weather'

export function WeatherChip({ day }: { day: string }) {
  const { create } = useItemEditor()
  const { city, weather: w, failed } = useWeather()
  const open = () => create('meteo')
  if (!city) return <button type="button" className="weather" onClick={open}>Ajouter la météo</button>
  if (!w) return <button type="button" className="weather" onClick={open}>{failed ? 'Météo indisponible' : city.name}</button>
  const s = sky(w.now.code, w.now.night), rain = rainToday(w, day, new Date().getHours()), temp = Math.round(w.now.temp)
  return (
    <button type="button" className="weather" onClick={open} aria-label={`Météo à ${city.name} : ${s.label}, ${temp} degrés`}>
      {temp}°, {rain ? `${rain.snow ? 'neige' : 'pluie'} vers ${rain.at} h` : s.label.toLowerCase()}
    </button>
  )
}
