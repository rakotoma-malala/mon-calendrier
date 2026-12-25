// Voyages : la liste des départs, et la page de chacun (valise, programme et billets, dépenses).
import { useState, type ReactNode } from 'react'
import { useCollection } from '../collections'
import { uid, useStore } from '../store'
import { Empty, ItemRow, Line } from '../components'
import { Icon } from '../icons'
import { Sheet } from '../Sheet'
import { useToday } from '../clock'
import { useAgenda } from '../useAgenda'
import { useItemEditor } from '../ItemEditor'
import { keyToDate } from '../dates'
import { euros, euros0 } from '../budget/logic'
import { useBudget } from '../budget/budget'
import { tripDays, tripMoney, tripPlans, tripWhen } from '../trips'
import { TripForm } from '../forms/TripForm'
import { TicketForm } from '../forms/TicketForm'
import { EventForm } from '../forms/EventForm'
import { newTx, TxForm } from '../forms/TxForm'
import type { Transaction, Trip } from '../types'

const short = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const dates = (t: Trip) => (t.from === t.to ? short(t.from) : `${short(t.from)} au ${short(t.to)}`)
type Open = (f: (close: () => void) => ReactNode) => void

export function Trips() {
  const { items } = useCollection('trips')
  const day = useToday()
  const next = items.filter((t) => t.to >= day).sort((a, b) => a.from.localeCompare(b.from)), past = items.filter((t) => t.to < day).sort((a, b) => b.from.localeCompare(a.from))
  const [id, setId] = useState(next.length === 1 ? next[0].id : '')
  const [form, setForm] = useState<((close: () => void) => ReactNode) | null>(null)
  const open: Open = (f) => setForm(() => f)
  const edit = (p: { editing?: Trip; again?: Trip }) => open((close) => <TripForm {...p} onDone={(x) => { close(); if (x) setId(x) }} />)
  const t = items.find((x) => x.id === id)
  const sheet = form && <Sheet onClose={() => setForm(null)}>{form(() => setForm(null))}</Sheet>
  if (t) return <><TripPage key={t.id} t={t} back={() => setId('')} edit={edit} open={open} />{sheet}</>

  const line = (x: Trip) => {
    const w = tripWhen(x, day), n = x.items.filter((y) => y.done).length
    return <Line key={x.id} title={x.name} detail={[dates(x), w.phase === 'apres' ? undefined : w.label, w.phase === 'avant' && x.items.length ? `valise ${n} sur ${x.items.length}` : undefined].filter(Boolean).join(' · ')} onOpen={() => setId(x.id)}><button type="button" className="do" onClick={() => edit({ again: x })}>Refaire</button></Line>
  }
  return (
    <>
      <button className="add-wide" onClick={() => edit({})}>+ Préparer un voyage</button>
      {next.length > 0 && <ul className="tasks">{next.map(line)}</ul>}
      {!items.length && <Empty>Dis où tu vas et combien de jours : la valise se remplit toute seule, et tes billets et dépenses se rangent au même endroit.</Empty>}
      {past.length > 0 && <><h2 className="day">Déjà partis</h2><ul className="tasks">{past.map(line)}</ul></>}
      {sheet}
    </>
  )
}

function TripPage({ t, back, edit, open }: { t: Trip; back: () => void; edit: (p: { editing?: Trip; again?: Trip }) => void; open: Open }) {
  const { data } = useStore()
  const day = useToday(), agenda = useAgenda()
  const when = tripWhen(t, day), money = tripMoney(t, data.transactions, day), plans = tripPlans(t, agenda)
  const done = t.items.filter((x) => x.done).length, days = tripDays(t)
  // Avant de partir on fait sa valise, sur place on suit le programme, au retour on fait les comptes
  const [tab, setTab] = useState<'valise' | 'programme' | 'depenses'>(when.phase === 'pendant' ? 'programme' : when.phase === 'apres' ? 'depenses' : 'valise')
  const tabs = [['valise', 'Valise', t.items.length ? `${done}/${t.items.length}` : '0'], ['programme', 'Programme', String(plans.length)], ['depenses', 'Dépenses', euros0(money.total)]] as const
  return (
    <>
      <button type="button" className="link" onClick={back}>‹ Tous les voyages</button>
      <section className="board trip-head">
        <div className="live-in">
          <p className="board-kicker">🧳 {dates(t)}, {days} jour{days > 1 ? 's' : ''}</p>
          <strong className="trip-name">{t.name}</strong>
          <p className="trip-when">{when.label}</p>
          <div className="row"><button type="button" className="grow" onClick={() => edit({ editing: t })}>Modifier</button><button type="button" className="grow" onClick={() => edit({ again: t })}>Refaire</button></div>
        </div>
      </section>
      <div className="seg trip-tabs">{tabs.map(([k, l, n]) => <button key={k} className={k === tab ? 'on' : ''} aria-pressed={k === tab} onClick={() => setTab(k)}>{l}<small>{n}</small></button>)}</div>
      {tab === 'valise' ? <Suitcase t={t} /> : tab === 'programme' ? <Plans t={t} plans={plans} open={open} /> : <Money t={t} money={money} before={when.phase === 'avant'} open={open} />}
    </>
  )
}

function Plans({ t, plans, open }: { t: Trip; plans: ReturnType<typeof tripPlans>; open: Open }) {
  const { tap } = useItemEditor()
  // Sur place, on ajoute pour aujourd'hui ; avant ou après, pour le jour du départ
  const now = useToday(), day = now >= t.from && now <= t.to ? now : t.from
  return (
    <>
      <div className="row two">
        <button onClick={() => open((x) => <TicketForm day={day} onDone={x} />)}>+ Billet</button>
        <button onClick={() => open((x) => <EventForm editing={null} date={day} preset={{ time: '12:00' }} onDone={x} />)}>+ Événement</button>
      </div>
      {plans.length ? <ul className="list">{plans.map((i) => <ItemRow key={i.id} dated item={i} onClick={tap(i)} />)}</ul>
        : <Empty>Train, avion, resto réservé : tout ce qui tombe pendant le voyage s’affiche ici.</Empty>}
    </>
  )
}

function Money({ t, money, before, open }: { t: Trip; money: ReturnType<typeof tripMoney>; before: boolean; open: Open }) {
  const { saveTx, deleteTx } = useBudget()
  const day = useToday()
  const form = (x: Transaction, isNew: boolean) => open((close) => <TxForm initial={x} onCancel={close} onSave={(y, people) => { saveTx(y, people); close() }} onDelete={isNew ? undefined : () => { deleteTx(x.id); close() }} />)
  return (
    <>
      {money.total > 0 && <p className="card daily"><b>{euros(money.total)}</b><span>{money.perDay ? `pour ce voyage, soit ${euros0(money.perDay)} par jour` : before ? 'déjà payés avant de partir' : 'dépensés pour l’instant'}</span></p>}
      <button className="add-wide" onClick={() => form({ ...newTx('depense', day), trip: t.id, category: '✈️ Voyages' }, true)}>+ Dépense</button>
      {money.list.length ? <ul className="tasks">{money.list.map((x) => (
        <Line key={x.id} title={x.label} detail={`${short(x.date)} · ${x.category}`} onOpen={() => form(x, false)}><b className="neg">{euros(x.amount)}</b></Line>
      ))}</ul> : <Empty>Billets, hôtel, restos sur place : une dépense notée pendant le voyage se range ici toute seule.</Empty>}
    </>
  )
}

function Suitcase({ t }: { t: Trip }) {
  const { patch } = useCollection('trips')
  const [text, setText] = useState('')
  const left = t.items.filter((x) => !x.done), done = t.items.filter((x) => x.done)
  const add = () => {
    const names = text.split(/[,;]+/).map((x) => x.trim()).filter((n) => n && !t.items.some((x) => x.name.toLowerCase() === n.toLowerCase()))
    if (names.length) patch(t.id, { items: [...t.items, ...names.map((n) => ({ id: uid(), name: n.charAt(0).toUpperCase() + n.slice(1) }))] })
    setText('')
  }
  const mark = (x: string) => patch(t.id, { items: t.items.map((y) => (y.id === x ? { ...y, done: !y.done } : y)) })
  return (
    <>
      <div className="trip-pack">
        <span className="bar"><i style={{ width: `${t.items.length ? (done.length / t.items.length) * 100 : 0}%` }} /></span>
        <span className="muted">{left.length ? `${done.length} sur ${t.items.length} dans la valise` : '✅ Valise bouclée'}</span>
      </div>
      <form className="row" onSubmit={(e) => (e.preventDefault(), add())}>
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Ajouter à la valise" placeholder="Ajouter (ex. Switch, livre)" enterKeyHint="done" />
        <button disabled={!text.trim()}>Ajouter</button>
      </form>
      <ul className="tasks shop">
        {[...left, ...done].map((x) => (
          <li key={x.id} className={x.done ? 'got' : ''}>
            <button type="button" className="line" aria-pressed={!!x.done} onClick={() => mark(x.id)}>
              <span className={`box${x.done ? ' on' : ''}`} aria-hidden="true">{x.done && <Icon name="check" size={16} />}</span>{x.name}
            </button>
            <button type="button" className="line-x" aria-label={`Enlever ${x.name}`} onClick={() => patch(t.id, { items: t.items.filter((y) => y.id !== x.id) }, `${x.name} : enlevé`)}><Icon name="close" size={18} /></button>
          </li>
        ))}
      </ul>
    </>
  )
}
