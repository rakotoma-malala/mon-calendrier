import { useStore } from '../store'
import { agendaItems, itemsOnDay } from '../agenda'
import { addDays, dayKey, dayLabel, today } from '../dates'
import { Empty, Header, ItemRow } from '../components'

export default function Home() {
  const { data, sports } = useStore()
  const items = agendaItems(data.events, sports)
  const todayTasks = data.tasks.filter((t) => t.date === today())
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i))

  return (
    <>
      <Header title="Aujourd'hui" />
      <section className="card">
        <h2>💼 Tâches du jour</h2>
        {todayTasks.length ? (
          <ul className="tasks">
            {todayTasks.map((t) => (
              <li key={t.id}>{t.done ? '✅' : '⬜'} {t.text}</li>
            ))}
          </ul>
        ) : (
          <Empty>Aucune tâche pour aujourd'hui.</Empty>
        )}
      </section>
      {days.map((d, i) => {
        const list = itemsOnDay(items, dayKey(d))
        if (i > 0 && !list.length) return null
        return (
          <section key={dayKey(d)}>
            <h2 className="day">{i === 0 ? "Aujourd'hui" : dayLabel(d)}</h2>
            {list.length ? <ul className="list">{list.map((it) => <ItemRow key={it.id} item={it} />)}</ul> : <Empty>Rien de prévu.</Empty>}
          </section>
        )
      })}
    </>
  )
}
