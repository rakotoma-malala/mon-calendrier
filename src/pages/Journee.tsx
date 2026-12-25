// Onglet Journée : quatorze jours à choisir, et le jour choisi heure par heure. Toucher une heure vide y ajoute quelque chose.
import { useLayoutEffect, useRef, useState } from 'react'
import { ItemTitle } from '../ItemTitle'
import { useAgenda } from '../useAgenda'
import { useItemEditor } from '../ItemEditor'
import { sectionById } from '../sections'
import { addDays, dayKey } from '../dates'
import { Icon } from '../icons'
import { useMinute } from '../clock'
import { firstHour, JOURNEE, layoutDay } from '../dayLayout'
import { at, time } from './home/shared'
import { CineGroup } from './home/CineGroup'
import { Row } from './home/Row'
import { TTToggle } from './home/TTToggle'
import { SportsDown } from '../SportsDown'

const { end: END, hour: HOUR } = JOURNEE
const DAYS = 14
const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60
const titleOf = (n: number, d: Date) => (n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }))

export default function Journee() {
  const agenda = useAgenda()
  const { create } = useItemEditor()
  useMinute()
  const [sel, setSel] = useState(0)
  const now = new Date(), days = Array.from({ length: DAYS }, (_, i) => addDays(now, i))
  const day = days[sel], key = dayKey(day)
  const { presence, events, cinema, allDay } = agenda.day(key)
  const dated = (l: typeof events) => l.map((item) => ({ id: item.id, item, start: at(item), end: item.end ? new Date(item.end) : undefined }))
  const items = dated(events), work = dated(presence)
  const START = firstHour([...items, ...work], sel === 0 ? now : undefined)
  // Journée de travail : une plage de fond sur toute sa durée (9h–18h), les autres éléments par-dessus
  const layout = layoutDay(work, items, { ...JOURNEE, start: START })
  const head = useRef<HTMLDivElement>(null), rail = useRef<HTMLDivElement>(null)

  // Ouvre sur ce qui compte : l'heure actuelle (aujourd'hui) ou le 1er événement. Déjà à l'écran : rien ne bouge.
  useLayoutEffect(() => {
    if (!rail.current || !head.current) return
    const target = sel === 0 ? hourOf(new Date()) : items.length ? Math.min(...items.map((i) => hourOf(i.start))) : START
    const y = rail.current.getBoundingClientRect().top + window.scrollY + (target - START) * HOUR
    window.scrollTo({ top: y < window.innerHeight * .6 ? 0 : y - HOUR - head.current.offsetHeight })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel])

  /** Toucher une heure vide : un événement perso à cette heure, à la demi-heure près */
  const add = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('.jr-block')) return
    const h = Math.min(END - .5, START + Math.floor(((e.clientY - rail.current!.getBoundingClientRect().top) / HOUR) * 2) / 2)
    create('perso', key, { time: `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}` })
  }

  return (
    <div className="jr">
      <div className="jr-head" ref={head}>
        <div className="jr-top">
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
                <span className="jr-dots">{dots.map((s) => <i key={s} style={{ background: sectionById(s).color }} />)}</span>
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
      {!items.length && <p className="jr-free">{presence.length ? 'Rien d’autre que le travail.' : allDay.length ? 'Aucune heure prise.' : 'Journée libre.'} Touche une heure pour ajouter quelque chose.</p>}
      {/* Au clavier et avec VoiceOver, le bouton « + » du haut fait la même chose */}
      <div ref={rail} className="jr-rail" style={{ height: layout.height }} onClick={add}>
        {Array.from({ length: END - START }, (_, h) => (
          <span key={h} className="jr-hour" style={{ top: h * HOUR }}>{String(START + h).padStart(2, '0')}:00</span>
        ))}
        {layout.bands.map(({ item: { item: b }, top, height }) => (
          <div key={b.id} className="jr-band" style={{ top, height, '--c': sectionById(b.section).color } as React.CSSProperties}>
            <small>{b.title} · {b.detail}</small>
          </div>
        ))}
        {layout.blocks.map(({ item: { item: it, start }, top, height, col, cols }) => (
          <div key={it.id} className="jr-block taps" style={{ top, height, left: `calc(8px + (100% - 8px) * ${col} / ${cols})`, width: `calc((100% - 8px) / ${cols} - ${cols > 1 ? 4 : 0}px)`, '--c': sectionById(it.section).color } as React.CSSProperties}>
            <strong><ItemTitle item={it} emoji /></strong>
            <small>{[!(it.bits?.until || it.bits?.when) && time(start), it.detail].filter(Boolean).join(' · ')}</small>
          </div>
        ))}
        {sel === 0 && <span className="jr-now" style={{ top: (hourOf(now) - START) * HOUR }} />}
      </div>
    </div>
  )
}
