import { useState } from 'react'
import { useStore } from '../store'
import { Tabs } from '../components'
import { useScene } from '../decor/Decor'
import { retroHero } from '../decor/hero'
import { Space } from '../decor/Space'
import { useAgenda } from '../useAgenda'
import { addDays, dayKey, dayLabel, mondayOf } from '../dates'
import { useToday } from '../clock'
import type { WorkTask } from '../types'
import MonthRecap from './MonthRecap'
import Music from './Music'
import YearRecap from './YearRecap'
import Trophies from './Trophies'
import { useNav } from '../nav'
import { useItemEditor } from '../ItemEditor'

const VIEWS = [['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['musique', 'Musique'], ['trophees', 'Trophées']] as const
type View = (typeof VIEWS)[number][0]

export default function Retro() {
  const { data, sports } = useStore(), agenda = useAgenda()
  const { sub } = useNav()
  const { create } = useItemEditor()
  useToday()
  const hero = retroHero({ data, sports, agenda, now: new Date() })
  useScene({ kind: 'objet', object: hero.object, word: hero.word })
  const [copied, setCopied] = useState(false)
  const [chosen, setView] = useState<View | undefined>(() => VIEWS.find(([k]) => k === sub)?.[0])
  // Bascule le samedi : à partir du samedi, « cette semaine » = celle qui vient.
  const thisMon = mondayOf(addDays(new Date(), 2))
  const lastMon = addDays(thisMon, -7)
  const inRange = (t: WorkTask, from: Date, days: number) => t.date >= dayKey(from) && t.date < dayKey(addDays(from, days))

  const parts = [
    { icon: '✅', title: 'Fait', from: lastMon, tasks: data.tasks.filter((t) => t.done && inRange(t, lastMon, 7)), none: '(rien de noté)' },
    { icon: '📋', title: 'Prévu', from: thisMon, tasks: data.tasks.filter((t) => !t.done && inRange(t, lastMon, 14)), none: '(rien de prévu)' },
  ]
  // Semaine sans tâche : on ouvre sur le mois plutôt que sur une page vide
  const noted = parts.some((p) => p.tasks.length), view = chosen ?? (noted ? 'semaine' : 'mois')
  const text = parts.map((p) => [`${p.icon} ${p.title} la semaine du ${dayLabel(p.from)}`, ...(p.tasks.length ? p.tasks.map((t) => `- ${t.text}`) : [`- ${p.none}`])].join('\n')).join('\n\n')

  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <header className="top haut"><h1>Rétro</h1>{view === 'semaine' && noted && <button type="button" className="top-act" onClick={copy}>{copied ? 'Copié ✓' : 'Copier'}</button>}</header>
      <Space word={hero.word} />
      <div className="ev"><h2>{hero.title}</h2>{hero.sub && <p>{hero.sub}</p>}</div>
      <Tabs options={VIEWS} value={view} onChange={setView} />
      {view === 'trophees' ? <Trophies /> : view === 'musique' ? <Music /> : view === 'annee' ? <YearRecap /> : view === 'mois' ? <MonthRecap /> : <>
        <button className="add-wide" onClick={() => create('semaine')}>Voir la semaine sur une page</button>
        {parts.map((p) => (
        <section key={p.title} className="card recap">
          <h2>{p.title} <small className="muted">semaine du {dayLabel(p.from)}</small></h2>
          {p.tasks.length ? <ul>{p.tasks.map((t) => <li key={t.id}>{t.text}</li>)}</ul> : <p className="muted">{p.none}</p>}
        </section>
        ))}
      </>}
    </>
  )
}
