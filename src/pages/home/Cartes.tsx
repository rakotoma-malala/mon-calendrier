// Vue « Cartes » : un événement à la une, puis une tuile par section.
import { wornOn } from '../../perfumes/log'
import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { TaskTitle } from '../../TaskTitle'
import { useAgenda } from '../../useAgenda'
import { SECTIONS, sectionById } from '../../sections'
import { today } from '../../dates'
import { monthSummary } from '../../budget/logic'
import { at, dayName, sameDay, time } from './shared'

function countdown(d: Date) {
  const m = Math.max(0, Math.round((d.getTime() - Date.now()) / 60000))
  if (m < 60) return `dans ${m} min`
  if (m < 24 * 60) return `dans ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
  return dayName(d)
}
const when = (d: Date) =>
  sameDay(d, new Date()) ? `Aujourd’hui ${time(d)}` : `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })} · ${time(d)}`

export default function Cartes() {
  const { data } = useStore()
  const agenda = useAgenda()
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t) }, [])
  // « À la une » et tuiles : les événements, pas les lignes du budget (qui a sa propre tuile)
  const upcoming = agenda.upcoming().filter((i) => i.section !== 'budget')
  // À la une : le prochain qui n'a pas encore commencé (un week-end en cours reste dans les tuiles)
  const next = upcoming.find((i) => at(i).getTime() >= Date.now())
  const tasks = data.tasks.filter((t) => t.date === today())
  const done = tasks.filter((t) => t.done).length
  const reading = data.medias.filter((m) => m.status === 'en-cours')
  let n = 0
  const stagger = () => ({ animationDelay: `${n++ * 35}ms` })

  return (
    <div className="cartes">
      {next ? (
        <article className="hero enter" style={{ ...stagger(), '--c': sectionById(next.section).color } as React.CSSProperties}>
          <span className="hero-kicker">{sectionById(next.section).emoji} À la une · {countdown(at(next))}</span>
          <strong className="hero-title"><TaskTitle id={next.id} title={next.title} /></strong>
          <span className="hero-detail">{[next.detail, time(at(next))].filter(Boolean).join(' · ')}</span>
        </article>
      ) : (
        <article className="hero enter" style={{ '--c': '#8d8d86' } as React.CSSProperties}>
          <strong className="hero-title">Rien à l’horizon</strong>
          <span className="hero-detail">Ajoute une sortie depuis Sections.</span>
        </article>
      )}
      <div className="tiles">
        {SECTIONS.map((s) => {
          let body: React.ReactNode
          if (s.id === 'travail') {
            body = <>
              <span className="tile-main">{tasks.length ? `${done}/${tasks.length} tâches` : 'Aucune tâche'}</span>
              {tasks.length > 0 && <span className="bar"><i style={{ width: `${(done / tasks.length) * 100}%` }} /></span>}
            </>
          } else if (s.id === 'parfum') {
            const w = wornOn(data.perfumeLog, today())
            const ps = (w ?? []).map((id) => data.perfumes.find((x) => x.id === id)).filter((x) => !!x)
            body = ps.length
              ? <span className="tile-main">{ps.map((x) => x.name).join(' + ')}<small>{ps.length > 1 ? '🧪 layering' : ps[0].brand}</small></span>
              : <span className="tile-main muted">{w?.length === 0 ? 'Aucun aujourd’hui' : 'Pas encore choisi'}</span>
          } else if (s.id === 'budget') {
            // Même calcul que la page Budget : réel à ce jour (les lignes futures sont du prévu)
            const m = monthSummary(today().slice(0, 7), data.transactions ?? [], data.recurrings ?? [], today())
            const solde = m.revenus - m.depenses, dep = m.depenses
            body = m.done.length
              ? <span className="tile-main">{solde.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}<small>{dep.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })} dépensés ce mois</small></span>
              : <span className="tile-main muted">Rien ce mois</span>
          } else if (s.id === 'lego') {
            const todo = data.legos.filter((l) => l.status === 'a-construire' || l.status === 'en-cours')
            body = todo.length
              ? <span className="tile-main">{todo.length} à construire<small>{todo.find((l) => l.status === 'en-cours')?.name ?? todo[0].name}</small></span>
              : <span className="tile-main muted">{data.legos.length ? 'Tout est construit' : 'Aucun set'}</span>
          } else if (s.id === 'medias') {
            body = reading.length
              ? <span className="tile-main">{reading[0].title}<small>{[reading[0].progress, reading.length > 1 && `+${reading.length - 1}`].filter(Boolean).join(' · ')}</small></span>
              : <span className="tile-main muted">Rien en cours</span>
          } else {
            const it = upcoming.find((i) => i.section === s.id)
            body = it
              ? <span className="tile-main">{it.title}<small>{when(at(it))}</small></span>
              : <span className="tile-main muted">Rien de prévu</span>
          }
          return (
            <div key={s.id} className="tile enter" style={{ ...stagger(), '--c': s.color } as React.CSSProperties}>
              <span className="tile-head">{s.emoji} {s.label}</span>
              {body}
            </div>
          )
        })}
      </div>
    </div>
  )
}
