// Vue « Cartes » : un événement à la une, puis une tuile par section.
import { wornOn } from '../../perfumes/log'
import { useStore } from '../../store'
import { NextUp } from './NextUp'
import { useAgenda } from '../../useAgenda'
import { SECTIONS } from '../../sections'
import { today } from '../../dates'
import { dailyLeft, euros0, monthSummary } from '../../budget/logic'
import { useMinute } from '../../clock'
import { useNav } from '../../nav'
import { at, sameDay, time } from './shared'
import { reminders } from '../../pense'

const when = (d: Date) =>
  sameDay(d, new Date()) ? `Aujourd’hui ${time(d)}` : `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })} · ${time(d)}`

export default function Cartes() {
  const { data } = useStore()
  const agenda = useAgenda()
  useMinute()
  const { openSection } = useNav()
  // Tuiles : les événements, pas les lignes du budget (qui a sa propre tuile)
  const upcoming = agenda.upcoming().filter((i) => i.section !== 'budget')
  const tasks = data.tasks.filter((t) => t.date === today())
  const done = tasks.filter((t) => t.done).length
  const reading = data.medias.filter((m) => m.status === 'en-cours')
  let n = 0
  const stagger = () => ({ animationDelay: `${n++ * 35}ms` })

  return (
    <div className="cartes">
      <NextUp />
      <div className="tiles">
        {SECTIONS.filter((s) => !data.layout?.sections.includes(s.id)).map((s) => {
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
            const solde = m.revenus - m.depenses, dep = m.depenses, day = dailyLeft(m, today())
            body = m.done.length
              ? <span className="tile-main">{euros0(solde)}<small>{day && day.left > 0 ? `${euros0(Math.floor(day.perDay))} par jour d’ici fin du mois` : `${euros0(dep)} dépensés ce mois`}</small></span>
              : <span className="tile-main muted">Rien ce mois</span>
          } else if (s.id === 'courses') {
            const left = data.shopping.filter((x) => !x.done)
            body = left.length
              ? <span className="tile-main">{left.length} à acheter<small>{left.slice(0, 3).map((x) => x.name).join(', ')}</small></span>
              : <span className="tile-main muted">Rien à acheter</span>
          } else if (s.id === 'pense') {
            const l = reminders(data, today())
            body = l.length
              ? <span className="tile-main">{l[0].title}<small>{l[0].detail}</small></span>
              : <span className="tile-main muted">Rien à ne pas oublier</span>
          } else if (s.id === 'lieux') {
            const l = data.places.filter((p) => p.status === 'a-tester')
            body = l.length
              ? <span className="tile-main">{l.length} à tester<small>{l.at(-1)!.name}</small></span>
              : <span className="tile-main muted">Aucun lieu à tester</span>
          } else if (s.id === 'style') {
            const w = (wornOn(data.wearLog, today()) ?? []).map((id) => data.wears.find((x) => x.id === id)?.name).filter(Boolean)
            body = <span className={`tile-main${w.length ? '' : ' muted'}`}>{w.length ? w.join(' + ') : data.wears.length ? 'Pas encore noté' : 'Aucune pièce'}</span>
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
            <button key={s.id} className="tile enter" onClick={() => openSection(s.id)} style={{ ...stagger(), '--c': s.color } as React.CSSProperties}>
              <span className="tile-head"><i aria-hidden="true">{s.emoji}</i>{s.label}</span>
              {body}
            </button>
          )
        })}
      </div>
    </div>
  )
}
