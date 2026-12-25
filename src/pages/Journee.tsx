// Onglet Journée : quatorze jours à choisir, et le jour choisi en lignes hautes comme leur durée. Toucher une heure libre y ajoute quelque chose.
import { useLayoutEffect, useRef, useState } from 'react'
import { ItemTitle } from '../ItemTitle'
import { useAgenda } from '../useAgenda'
import { useItemEditor } from '../ItemEditor'
import { addDays, dayKey } from '../dates'
import { Icon } from '../icons'
import { useMinute } from '../clock'
import { dayRows, hourAt, hourLabel, hourOf, marks, type DayRow } from '../dayLayout'
import { detailOf, type AgendaItem } from '../agenda'
import { shownTitle } from '../sections'
import { useScene } from '../decor/Decor'
import { at, time } from './home/shared'
import { CineGroup } from './home/CineGroup'
import { Row } from './home/Row'
import { TTToggle } from './home/TTToggle'
import { SportsDown } from '../SportsDown'

const DAYS = 14
const titleOf = (n: number, d: Date) => (n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }))
/** Le détail d'une ligne qui dit déjà quand elle commence */
const tail = (i: AgendaItem) => [i.end && !i.bits?.until && `jusqu’à ${time(new Date(i.end))}`, i.bits ? detailOf(i.bits, ['when']) : i.detail].filter(Boolean).join(' · ')
type Timed = { item: AgendaItem; start: Date; end?: Date }

export default function Journee() {
  const agenda = useAgenda()
  const { create } = useItemEditor()
  useMinute()
  useScene({ kind: 'ciel' })
  const [sel, setSel] = useState(0)
  const now = new Date(), days = Array.from({ length: DAYS }, (_, i) => addDays(now, i))
  const day = days[sel], key = dayKey(day)
  const { presence, events, cinema, allDay } = agenda.day(key)
  const dated = (l: typeof events) => l.map((item): Timed => ({ item, start: at(item), end: item.end ? new Date(item.end) : undefined }))
  const rows = dayRows(dated([...presence, ...events]), sel === 0 ? now : undefined), hour = hourOf(now)
  const here = (r: DayRow<Timed>) => sel === 0 && hour >= r.from && hour < r.to
  const head = useRef<HTMLDivElement>(null), current = useRef<HTMLLIElement>(null)

  // Ouvre sur maintenant ; déjà à l'écran : rien ne bouge
  useLayoutEffect(() => {
    const y = current.current ? current.current.getBoundingClientRect().top + window.scrollY : 0
    window.scrollTo({ top: y < window.innerHeight * .6 ? 0 : y - 60 - head.current!.offsetHeight })
  }, [sel])

  /** Toucher du temps libre : un événement perso à cette heure, à la demi-heure près */
  const add = (r: DayRow<Timed>) => (e: React.MouseEvent) => {
    const b = e.currentTarget.getBoundingClientRect()
    create('perso', key, { time: hourAt(r, e.detail ? (e.clientY - b.top) / b.height : 0) })
  }
  const line = (r: DayRow<Timed>) => <span className="jr-now" style={{ top: `max(${r.item ? 40 : 6}px, ${((hour - r.from) / (r.to - r.from)) * 100}%)` }} aria-hidden="true" />

  return (
    <div className="jr haut">
      <div className="jr-head" ref={head}>
        <div className="top">
          <h1>{titleOf(sel, day)}</h1>
          {sel === 0 && <button type="button" className="round" aria-label="Ta story du jour" onClick={() => create('story')}><Icon name="camera" /></button>}
          <button type="button" className="round" aria-label="Ajouter ce jour-là" onClick={() => create('plus', key)}><Icon name="plus" /></button>
        </div>
        <div className="jr-strip">
          {days.map((d, i) => {
            const k = dayKey(d), dots = [...new Set(agenda.day(k).all.filter((it) => it.kind !== 'presence').map((it) => it.section))].slice(0, 4)
            return (
              <button type="button" key={k} className={`jr-day${i === sel ? ' on' : ''}`} aria-pressed={i === sel} onClick={() => setSel(i)}>
                <small>{d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</small>
                <strong>{d.getDate()}</strong>
                <span className="jr-dots">{dots.map((s) => <i key={s} />)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <TTToggle dayKey={key} />
      <SportsDown />
      {(allDay.length > 0 || cinema.length > 0) && (
        <div className="group-card jr-all">
          {allDay.map((it) => <Row key={it.id} item={it} day />)}
          <CineGroup items={cinema} render={(it) => <Row key={it.id} item={it} />} />
        </div>
      )}
      {!events.length && <p className="jr-free">{presence.length ? 'Rien d’autre que le travail.' : allDay.length ? 'Aucune heure prise.' : 'Journée libre.'} Touche une heure pour ajouter quelque chose.</p>}
      <ol className="jr-list">
        {rows.map((r) => {
          const it = r.item?.item, on = here(r), style = { '--t': `${Math.round((r.to - r.from) * 60)}` } as React.CSSProperties
          return it && it.kind !== 'presence' ? (
            <li key={it.id} ref={on ? current : undefined} className={`jr-row taps${on ? ' on' : ''}`} style={style}>
              <time>{hourLabel(r.from)}</time>
              <span className="jr-what">
                <strong><ItemTitle item={it} /></strong>
                {tail(it) && <small>{tail(it)}</small>}
              </span>
            </li>
          ) : (
            <li key={`${r.from}`} ref={on ? current : undefined} className={`jr-row${it ? '' : ' jr-gap'}${on ? ' on' : ''}`} style={style}>
              {it && <time>{hourLabel(r.from)}</time>}
              <button type="button" className="jr-add" onClick={add(r)}>
                {it ? <><strong>{shownTitle(it)}</strong><small>{tail(it)}</small></> : r.over ? `${shownTitle(r.over.item)} jusqu’à ${hourLabel(r.to)}` : `Libre jusqu’à ${hourLabel(r.to)}`}
                <span className="lu">, ajouter quelque chose</span>
              </button>
              {!it && marks(r).filter((h) => !on || Math.abs(h - hour) > .5).map((h) => <span key={h} className="jr-hour" style={{ top: `${((h - r.from) / (r.to - r.from)) * 100}%` }} aria-hidden="true">{hourLabel(h)}</span>)}
              {on && line(r)}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
