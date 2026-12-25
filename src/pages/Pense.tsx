// Pense-bête : choses à refaire, papiers, cadeaux, dettes, envies, voyages, billets, journal. Toucher une ligne la modifie.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useChoreDone, useCollection } from '../collections'
import { Check, Empty, Line } from '../components'
import { Sheet } from '../Sheet'
import { useNav } from '../nav'
import { useToday } from '../clock'
import { keyToDate, since, until } from '../dates'
import { euros } from '../budget/logic'
import { useBudget } from '../budget/budget'
import { birthdays, choreState, debtLabel, debtTotals, isFor, paperState, wishDue } from '../pense'
import { ChoreForm, DebtForm, GiftForm, PaperForm } from '../forms/PenseForms'
import { BirthdayForm } from '../forms/BirthdayForm'
import { ContactImport } from '../forms/ContactImport'
import { WishBuy, WishDecision, WishForm } from '../forms/WishForm'
import { Tickets } from './Tickets'
import { Trips } from './Trips'
import { Diary } from '../forms/DiaryForm'
import type { Gift } from '../types'

const TABS = [['refaire', '⏳ À refaire'], ['papiers', '📄 Papiers'], ['cadeaux', '🎁 Cadeaux'], ['dettes', '🤝 Qui doit quoi'], ['envies', '💭 Envies'], ['valises', '🧳 Voyages'], ['billets', '🎟️ Billets'], ['journal', '📝 Journal']] as const
export type PenseTab = (typeof TABS)[number][0]
const date = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const dayMonth = (k: string) => keyToDate(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

export default function Pense() {
  const { data } = useStore()
  const { sub } = useNav()
  const day = useToday()
  const [tab, setTab] = useState<PenseTab>(TABS.some(([k]) => k === sub) ? (sub as PenseTab) : 'refaire')
  const [form, setForm] = useState<((close: () => void) => ReactNode) | null>(null)
  // Onglet ouvert depuis l'accueil : visible, même s'il est au bout de la rangée
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => { tabs.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [tab])
  const open = (f: (close: () => void) => ReactNode) => setForm(() => f)
  const close = () => setForm(null)
  const choreDone = useChoreDone(), gifts = useCollection('gifts'), { settle } = useBudget()
  /** Envie sur laquelle il décide avant la date */
  const [deciding, setDeciding] = useState('')

  const refaire = () => {
    const rows = data.chores.map((c) => ({ c, s: choreState(c, day) })).sort((a, b) => (a.s.left ?? 9e9) - (b.s.left ?? 9e9))
    return <>
      <button className="add-wide" onClick={() => open((x) => <ChoreForm onDone={x} />)}>+ Ajouter</button>
      {rows.length ? <ul className="tasks">{rows.map(({ c, s }) => (
        <Line key={c.id} title={c.name} tone={s.due ? 'warn' : undefined} detail={[s.label, s.next, s.pace].filter(Boolean).join(' · ')} onOpen={() => open((x) => <ChoreForm editing={c} onDone={x} />)}>
          <button type="button" className="do" disabled={s.last === day} onClick={() => choreDone(c, day)}>{s.last === day ? '✓ Fait' : 'Fait'}</button>
        </Line>
      ))}</ul> : <Empty>Coiffeur, draps, dentiste : note la dernière fois, et Paddock te dit quand c’est le moment.</Empty>}
    </>
  }

  const papiers = () => <>
    <button className="add-wide" onClick={() => open((x) => <PaperForm onDone={x} />)}>+ Ajouter</button>
    {data.papers.length ? <ul className="tasks">{[...data.papers].sort((a, b) => a.due.localeCompare(b.due)).map((p) => {
      const s = paperState(p, day)
      return <Line key={p.id} title={p.name} tone={s.late ? 'no' : s.soon ? 'warn' : undefined} detail={[date(p.due), s.label, p.note].filter(Boolean).join(' · ')} onOpen={() => open((x) => <PaperForm editing={p} onDone={x} />)} />
    })}</ul> : <Empty>Passeport, assurance, garanties : l’accueil te prévient avant la date.</Empty>}
  </>

  const cadeaux = () => {
    const bs = birthdays(data.events, day)
    const line = (g: Gift) => (
      <Line key={g.id} title={g.idea} detail={[g.price && euros(g.price), g.givenAt && `offert ${since(g.givenAt, day)}`].filter(Boolean).join(' · ') || undefined} onOpen={() => open((x) => <GiftForm editing={g} onDone={x} />)}>
        <Check done={!!g.givenAt} label={g.givenAt ? 'Pas encore offert' : 'Marquer comme offert'} toggle={() => gifts.patch(g.id, { givenAt: g.givenAt ? undefined : day })} />
      </Line>
    )
    // Les proches dont l'anniversaire approche d'abord, puis ceux sans date connue
    const people = [...bs.map((b) => ({ key: b.id, who: b.who, when: `🎂 ${until(b.day, day)}`, list: data.gifts.filter((g) => isFor(g.who, b.title)), near: b.days <= 60 })),
      ...[...new Set(data.gifts.filter((g) => !bs.some((b) => isFor(g.who, b.title))).map((g) => g.who))].map((who) => ({ key: who, who, when: '', list: data.gifts.filter((g) => g.who === who), near: false }))]
      .filter((p) => p.list.length || p.near)
    return <>
      <div className="row two">
        <button onClick={() => open((x) => <GiftForm onDone={x} />)}>+ Idée cadeau</button>
        <button onClick={() => open((x) => <BirthdayForm onDone={x} />)}>+ Anniversaire</button>
      </div>
      <button className="add-wide" onClick={() => open((x) => <ContactImport onDone={x} />)}>📇 Importer depuis mes contacts</button>
      {people.length ? people.map((p) => (
        <section key={p.key}>
          <h2 className="day">{p.who} {p.when ? <small className="muted">{p.when}</small> : <button type="button" className="link" onClick={() => open((x) => <BirthdayForm who={p.who} onDone={x} />)}>Ajouter son anniversaire</button>}</h2>
          {p.list.length ? <ul className="tasks">{p.list.map(line)}</ul> : <button className="add-wide" onClick={() => open((x) => <GiftForm who={p.who} onDone={x} />)}>Pas encore d’idée : en noter une</button>}
        </section>
      )) : <Empty>Note une idée quand quelqu’un en parle. Elle ressort 2 semaines avant son anniversaire.</Empty>}
      {bs.length > 0 && <>
        <h2 className="day">🎂 Anniversaires ({bs.length})</h2>
        <ul className="tasks">{bs.map((b) => <Line key={b.id} title={b.who || b.title} detail={[dayMonth(b.day), until(b.day, day), b.age && `${b.age} ans`].filter(Boolean).join(' · ')} onOpen={() => open((x) => <BirthdayForm editing={data.events.find((e) => e.id === b.id)} onDone={x} />)} />)}</ul>
      </>}
    </>
  }

  const dettes = () => {
    const { toMe, byMe } = debtTotals(data.debts)
    const openOnes = data.debts.filter((d) => !d.settledAt), old = data.debts.filter((d) => d.settledAt)
    const line = (d: (typeof openOnes)[number]) => (
      <Line key={d.id} title={<>{debtLabel(d)} <span className={d.mine ? 'neg' : 'pos'}>{euros(d.amount)}</span></>} detail={[d.what, d.settledAt ? `remboursé ${since(d.settledAt, day)}` : since(d.date, day)].filter(Boolean).join(' · ')} onOpen={() => open((x) => <DebtForm editing={d} onDone={x} />)}>
        <Check done={!!d.settledAt} label={d.settledAt ? 'Pas encore remboursé' : 'Marquer comme remboursé'} toggle={() => settle(d, day)} />
      </Line>
    )
    return <>
      {openOnes.length > 0 && <div className="duo"><p className="card"><b className="pos">{euros(toMe)}</b><small>On te doit</small></p><p className="card"><b className="neg">{euros(byMe)}</b><small>Tu dois</small></p></div>}
      <button className="add-wide" onClick={() => open((x) => <DebtForm onDone={x} />)}>+ Ajouter</button>
      {openOnes.length ? <ul className="tasks">{openOnes.map(line)}</ul> : <Empty>Personne ne doit rien à personne.</Empty>}
      {old.length > 0 && <details className="card"><summary className="muted">Remboursés ({old.length})</summary><ul className="tasks">{old.map(line)}</ul></details>}
    </>
  }

  const envies = () => {
    const wait = data.wishes.filter((w) => !w.decided).sort((a, b) => a.askAt.localeCompare(b.askAt)), old = data.wishes.filter((w) => w.decided).reverse()
    const now = wait.filter((w) => wishDue(w, day) || w.id === deciding), later = wait.filter((w) => !now.includes(w))
    const passed = old.filter((w) => w.decided === 'non'), kept = passed.reduce((n, w) => n + (w.price ?? 0), 0)
    return <>
      <button className="add-wide" onClick={() => open((x) => <WishForm onDone={x} />)}>+ Noter une envie</button>
      {now.map((w) => <WishDecision key={w.id} wish={w} onBuy={() => open((x) => <WishBuy wish={w} onDone={x} />)} />)}
      {later.length > 0 && <ul className="tasks">{later.map((w) => (
        <Line key={w.id} title={w.name} detail={[w.price && euros(w.price), `on en reparle ${until(w.askAt, day)}`].filter(Boolean).join(' · ')} onOpen={() => open((x) => <WishForm editing={w} onDone={x} />)}>
          <button type="button" className="do" onClick={() => setDeciding(w.id)}>Décider</button>
        </Line>
      ))}</ul>}
      {!wait.length && <Empty>Un truc te tente ? Note-le ici. Paddock te redemande 2 semaines plus tard si tu en as toujours envie.</Empty>}
      {kept > 0 && <p className="card daily"><b>{euros(kept)}</b><span>pas dépensés, grâce à {passed.length > 1 ? `${passed.length} envies passées` : 'une envie passée'}</span></p>}
      {old.length > 0 && <details className="card"><summary className="muted">Décidées ({old.length})</summary><ul className="tasks">{old.map((w) => <Line key={w.id} title={w.name} detail={[w.decided === 'achete' ? '✅ acheté' : '🙅 plus envie', w.decidedAt && since(w.decidedAt, day), w.price && euros(w.price)].filter(Boolean).join(' · ')} onOpen={() => open((x) => <WishForm editing={w} onDone={x} />)} />)}</ul></details>}
    </>
  }

  return (
    <>
      <div className="chips" ref={tabs}>{TABS.map(([k, l]) => <button key={k} className={k === tab ? 'on' : ''} aria-pressed={k === tab} onClick={() => setTab(k)}>{l}</button>)}</div>
      {{ refaire, papiers, cadeaux, dettes, envies, valises: () => <Trips />, billets: () => <Tickets open={open} />, journal: () => <Diary open={open} /> }[tab]()}
      {form && <Sheet onClose={close}>{form(close)}</Sheet>}
    </>
  )
}
