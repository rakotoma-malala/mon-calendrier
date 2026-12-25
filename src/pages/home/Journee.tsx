// Vue « Journée » : bandeau de jours + frise horaire, l'heure comme espace.
import { useLayoutEffect, useRef, useState } from 'react'
import { ItemTitle } from '../../ItemTitle'
import { useAgenda } from '../../useAgenda'
import { sectionById } from '../../sections'
import { dayKey, today } from '../../dates'
import { at, time } from './shared'
import { CineGroup } from './CineGroup'
import { TTToggle } from './TTToggle'
import { useMinute } from '../../clock'

import { JOURNEE, layoutDay } from '../../dayLayout'

const { start: START, end: END, hour: HOUR } = JOURNEE

export default function Journee() {
  const agenda = useAgenda()
  useMinute()
  const tasks = agenda.day(today()).all.filter((i) => i.kind === 'tache')
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d })
  const [sel, setSel] = useState(0)
  const [open, setOpen] = useState(false)
  const day = days[sel]
  const d = agenda.day(dayKey(day))
  const { presence, events, cinema: cine, allDay: banner } = d
  const dated = (l: typeof events) => l.map((item) => ({ id: item.id, item, start: at(item), end: item.end ? new Date(item.end) : undefined }))
  const items = dated(events)
  // Journée de travail : une plage de fond sur toute sa durée (9h–18h), les autres éléments par-dessus
  const layout = layoutDay(dated(presence), items)
  const now = new Date()
  const nowY = (now.getHours() + now.getMinutes() / 60 - START) * HOUR
  const done = tasks.filter((t) => t.done).length
  const rail = useRef<HTMLDivElement>(null)

  // Ouvre la frise sur ce qui compte : l'heure actuelle (aujourd'hui) ou le 1er événement, 1 h avant.
  useLayoutEffect(() => {
    if (!rail.current) return
    const first = items[0] ? items[0].start.getHours() + items[0].start.getMinutes() / 60 : 9
    const target = sel === 0 ? now.getHours() + now.getMinutes() / 60 : first
    const y = rail.current.getBoundingClientRect().top + window.scrollY + (Math.max(START, target - 1) - START) * HOUR - 120
    window.scrollTo({ top: Math.max(0, y) })
  }, [sel])

  return (
    <div className="jr">
      <div className="jr-strip">
        {days.map((d, i) => {
          const dots = [...new Set(agenda.day(dayKey(d)).all.map((it) => it.section))]
          return (
            <button key={i} className={`jr-day${i === sel ? ' on' : ''}`} aria-pressed={i === sel} onClick={() => setSel(i)}>
              <small>{d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</small>
              <strong>{d.getDate()}</strong>
              <span className="jr-dots">{dots.map((s) => <i key={s} style={{ background: sectionById(s).color }} />)}</span>
            </button>
          )
        })}
      </div>
      {sel === 0 && tasks.length > 0 && (
        <button className="jr-tasks" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span>💼 Travail · {done}/{tasks.length} tâches</span>
          <span className={`jr-caret${open ? ' open' : ''}`}>›</span>
        </button>
      )}
      {sel === 0 && open && (
        <ul className="jr-list">{tasks.map((t) => <li key={t.id} className="taps"><ItemTitle item={t} /></li>)}</ul>
      )}
      <TTToggle dayKey={dayKey(day)} />
      <CineGroup className="jr-list" items={cine} render={(it) => <div key={it.id} className="cine-item taps"><strong><ItemTitle item={it} /></strong> <small className="muted">{it.detail}</small></div>} />
      {banner.length > 0 && (
        <ul className="jr-list">{banner.map((it) => <li key={it.id} className="taps"><strong><ItemTitle item={it} emoji /></strong> <small className="muted">{it.detail}</small></li>)}</ul>
      )}
      <div ref={rail} className="jr-rail" style={{ height: layout.height }}>
        {Array.from({ length: END - START }, (_, h) => (
          <span key={h} className="jr-hour" style={{ top: h * HOUR }}>{String(START + h).padStart(2, '0')}:00</span>
        ))}
        {layout.bands.map(({ item: { item: b }, top, height }) => (
          <div key={b.id} className="jr-band" style={{ top, height, '--c': sectionById(b.section).color } as React.CSSProperties}>
            <small>{b.title} · {b.detail}</small>
          </div>
        ))}
        {layout.blocks.map(({ item: { item: it, start }, top, height, col, cols }) => {
          const s = sectionById(it.section)
          return (
            <div key={it.id} className="jr-block taps" style={{ top, height, left: `calc(8px + (100% - 8px) * ${col} / ${cols})`, width: `calc((100% - 8px) / ${cols} - ${cols > 1 ? 4 : 0}px)`, '--c': s.color } as React.CSSProperties}>
              <strong><ItemTitle item={it} emoji /></strong>
              <small>{[!(it.bits?.until || it.bits?.when) && time(start), it.detail].filter(Boolean).join(' · ')}</small>
            </div>
          )
        })}
        {sel === 0 && nowY > 0 && <span className="jr-now" style={{ top: nowY }} />}
        {!items.length && !presence.length && !banner.length && !cine.length && <p className="jr-empty">Journée libre</p>}
      </div>
    </div>
  )
}
