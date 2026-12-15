// Vue « Journée » : bandeau de jours + frise horaire, l'heure comme espace.
import { useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { agendaItems, onDay } from '../../agenda'
import { sectionById } from '../../sections'
import { dayKey, today } from '../../dates'
import { at, sameDay, time } from './shared'

const START = 8, END = 24, HOUR = 56, BLOCK = 48 // px
let prevBottom = -Infinity

export default function Journee() {
  const { data, sports } = useStore()
  const all = agendaItems(data.events, sports).map((i) => ({ ...i, start: at(i) }))
  const tasks = data.tasks.filter((t) => t.date === today())
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d })
  const [sel, setSel] = useState(0)
  const [open, setOpen] = useState(false)
  const day = days[sel]
  const touching = all.filter((i) => onDay({ start: i.start.toISOString(), end: i.end }, dayKey(day)))
  // Toute la journée, ou commencé un autre jour : en bandeau au‑dessus de la frise
  const banner = touching.filter((i) => i.allDay || !sameDay(i.start, day))
  const items = touching.filter((i) => !banner.includes(i))
  const now = new Date()
  const nowY = (now.getHours() + now.getMinutes() / 60 - START) * HOUR
  const done = tasks.filter((t) => t.done).length
  const rail = useRef<HTMLDivElement>(null)

  // Ouvre la frise sur ce qui compte : l'heure actuelle (aujourd'hui) ou le 1er événement, 1 h avant.
  useLayoutEffect(() => {
    if (!rail.current) return
    const first = items[0] ? items[0].start.getHours() + items[0].start.getMinutes() / 60 : START + 1
    const target = sel === 0 ? Math.min(now.getHours() + now.getMinutes() / 60, first) : first
    const y = rail.current.getBoundingClientRect().top + window.scrollY + (Math.max(START, target - 1) - START) * HOUR - 120
    window.scrollTo({ top: Math.max(0, y) })
  }, [sel])

  return (
    <div className="jr">
      <div className="jr-strip">
        {days.map((d, i) => {
          const dots = [...new Set(all.filter((it) => onDay({ start: it.start.toISOString(), end: it.end }, dayKey(d))).map((it) => it.section))]
          return (
            <button key={i} className={`jr-day${i === sel ? ' on' : ''}`} onClick={() => setSel(i)}>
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
        <ul className="jr-list">{tasks.map((t) => <li key={t.id}>{t.done ? '✅' : '⬜'} {t.text}</li>)}</ul>
      )}
      {banner.length > 0 && (
        <ul className="jr-list">{banner.map((it) => <li key={it.id}>{sectionById(it.section).emoji} <strong>{it.title}</strong> <small className="muted">{it.detail}</small></li>)}</ul>
      )}
      <div ref={rail} className="jr-rail" style={{ height: (END - START) * HOUR }}>
        {(() => { prevBottom = -Infinity; return null })()}
        {Array.from({ length: END - START }, (_, h) => (
          <span key={h} className="jr-hour" style={{ top: h * HOUR }}>{String(START + h).padStart(2, '0')}:00</span>
        ))}
        {items.map((it, i) => {
          const s = sectionById(it.section)
          // Événements rapprochés : on empile au lieu de superposer.
          const raw = (it.start.getHours() + it.start.getMinutes() / 60 - START) * HOUR
          const y = i === 0 ? raw : Math.max(raw, prevBottom + 4)
          prevBottom = y + BLOCK
          return (
            <div key={it.id} className="jr-block" style={{ top: y, '--c': s.color } as React.CSSProperties}>
              <strong>{s.emoji} {it.title}</strong>
              <small>{[time(it.start), it.detail].filter(Boolean).join(' · ')}</small>
            </div>
          )
        })}
        {sel === 0 && nowY > 0 && <span className="jr-now" style={{ top: nowY }} />}
        {!items.length && !banner.length && <p className="jr-empty">Journée libre</p>}
      </div>
    </div>
  )
}
