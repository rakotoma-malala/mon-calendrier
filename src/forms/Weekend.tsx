// Le programme d'un week-end de course (`weekend`, src/weekend.ts) : essais, qualifs, sprint et course, à l'heure du téléphone.
import { keyToDate } from '../dates'
import { useMinute } from '../clock'
import { weekend } from '../weekend'
import type { SportEvent } from '../types'

const hour = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function Weekend({ race }: { race: SportEvent }) {
  useMinute()
  const days = weekend(race, new Date())
  if (!days.length) return null
  return (
    <div className="weekend">
      {days.map(({ day, rows }) => (
        <section key={day}>
          <h3>{keyToDate(day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          <ul>
            {rows.map((r) => (
              <li key={r.k} className={`${r.state}${r.k === 'course' ? ' main' : ''}`}>
                <b>{r.noTime ? '?' : hour(r.start)}</b>
                <span>{r.label}</span>
                {r.state === 'direct' ? <em>En ce moment</em> : r.state === 'prochain' ? <em>À suivre</em> : r.state === 'fini' && <small>Terminé</small>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
