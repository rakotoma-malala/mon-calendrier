// « Ta semaine » : tout ce qui arrive sur une page. Proposée sur l'accueil le dimanche soir, ouverte aussi depuis Plus et Récap.
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { useMinute, useToday } from '../clock'
import { useWeather } from '../useWeather'
import { useNav } from '../nav'
import { useItemEditor } from '../ItemEditor'
import { euros0 } from '../budget/logic'
import { bareTitle } from '../components'
import { keyToDate, timeLabel } from '../dates'
import { sectionById } from '../sections'
import { sky } from '../weather'
import { weekAhead, weekMoment, weekStart, type WeekDay } from '../week'
import type { AgendaItem } from '../agenda'

const s = (n: number) => (n > 1 ? 's' : '')
const short = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })

function useWeek() {
  const { data } = useStore()
  const agenda = useAgenda(), day = useToday()
  return weekAhead(data, agenda, weekStart(day))
}

export function WeekSheet({ onDone }: { onDone: () => void }) {
  const w = useWeek()
  const { weather } = useWeather()
  const { openSection } = useNav()
  const editor = useItemEditor()
  const go = (i: AgendaItem) => { if (editor.editable(i.id)) editor.open(i.id); else { onDone(); openSection(i.section) } }
  const label = (i: AgendaItem) => { const t = bareTitle(i.title); return /^\p{Extended_Pictographic}/u.test(t) ? t : `${sectionById(i.section).emoji} ${t}` }
  const row = (d: WeekDay) => {
    const sun = weather?.days.find((x) => x.day === d.day), date = keyToDate(d.day)
    return (
      <li key={d.day}>
        <span className="wk-date">{date.toLocaleDateString('fr-FR', { weekday: 'short' })}<b>{date.getDate()}</b></span>
        <div className="grow">
          {(d.tag || sun) && <p className="wk-top"><span>{d.tag}</span>{sun && <span>{sky(sun.code).icon} {Math.round(sun.min)}° / {Math.round(sun.max)}°{sun.rain >= 50 ? ` ☔ ${sun.rain} %` : ''}</span>}</p>}
          {d.items.map((i) => <button type="button" key={i.id} className="line" onClick={() => go(i)}><small>{i.allDay || new Date(i.start).toDateString() !== date.toDateString() ? 'Jour' : timeLabel(i.start)}</small><span>{label(i)}</span></button>)}
          {d.menu.length > 0 && <p className="wk-menu">🍝 {d.menu.join(', ')}</p>}
          {!d.items.length && !d.menu.length && <p className="wk-menu">Rien de prévu</p>}
        </div>
      </li>
    )
  }
  return (
    <div className="week">
      <h2>🗓️ Ta semaine</h2>
      <p className="muted">Du {short(w.from)} au {short(w.to)}</p>
      <div className="trio">
        <p><b>{w.plans}</b><small>rendez-vous{'\u00a0'}et tâches</small></p>
        <p><b>{w.matches}</b><small>{w.matches > 1 ? 'matchs et courses' : 'match ou course'}</small></p>
        <p><b>{euros0(w.out)}</b><small>de dépenses prévues</small></p>
      </div>
      {w.prep.length > 0 && <>
        <h3>À préparer</h3>
        <ul className="tasks">{w.prep.map((p) => <li key={p.section + p.id}><button type="button" className="line" onClick={() => { onDone(); openSection(p.section, p.sub) }}><span><b>{bareTitle(p.title)}</b>{p.detail && <small>{p.detail}</small>}</span></button></li>)}</ul>
      </>}
      <h3>Jour par jour</h3>
      <ul className="tasks wk">{w.days.map(row)}</ul>
      {w.money.length > 0 && <>
        <h3>Ce qui tombe sur ton compte</h3>
        <ul className="tasks">{w.money.map((m) => <li key={m.id}><span className="grow">{m.label}<small className="muted block">{short(m.day)}</small></span><b className={m.kind === 'revenu' ? 'pos' : 'neg'}>{m.kind === 'revenu' ? '+' : '−'}{euros0(m.amount)}</b></li>)}</ul>
      </>}
    </div>
  )
}

/** Accueil, dimanche soir et lundi matin */
export function WeekCard() {
  useMinute()
  return weekMoment(new Date()) ? <Invite /> : null
}
function Invite() {
  const w = useWeek()
  const { create } = useItemEditor()
  const parts = [w.plans && `${w.plans} rendez-vous ou tâche${s(w.plans)}`, w.matches && `${w.matches} match${s(w.matches)}`, w.out && `${euros0(w.out)} qui tombent`, w.prep.length && `${w.prep.length} chose${s(w.prep.length)} à préparer`].filter(Boolean)
  return (
    <button type="button" className="card week-card" onClick={() => create('semaine')}>
      <span aria-hidden="true">🗓️</span><span className="grow"><b>Ta semaine sur une page</b><small className="muted block">{parts.length ? parts.join(', ') : 'Elle est vide, profite'}</small></span>
    </button>
  )
}
