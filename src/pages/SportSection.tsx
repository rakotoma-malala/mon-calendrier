import { useState } from 'react'
import { useStore } from '../store'
import { buildAgenda, detailOf } from '../agenda'
import { Empty, ItemRow, Tabs } from '../components'
import { dayLabel } from '../dates'
import Lineup from './Lineup'
import { FootStats, MotoStats } from './Stats'
import { useLive } from '../useLive'
import { liveEvents } from '../special'
import { RevealAll, SpoilGate, SpoilSwitch } from '../forms/Spoil'
import { Pronos } from './Pronos'
import { useItemEditor } from '../ItemEditor'
import { ToCalendarLink } from '../forms/ToCalendar'
import { Weekend } from '../forms/Weekend'
import { SportsDown } from '../SportsDown'

/** À venir : les premiers seulement, le reste au toucher ; les pronos viennent juste après */
const FIRST = 3

export default function SportSection({ section }: { section: 'foot' | 'esport' | 'moto' }) {
  const { sports, sportsUpdatedAt, sportsDown } = useStore()
  const [tag, setTag] = useState('all')
  const [all, setAll] = useState(false)
  /** `undefined` = rien touché encore : le programme du prochain week-end de course est déplié */
  const [touched, setOpen] = useState<string | null>()
  const [view, setView] = useState<'matchs' | 'classements' | 'coupes' | 'psg' | 'actus'>('matchs')
  const liveEv = section === 'esport' ? undefined : liveEvents(sports.filter((s) => s.section === section), new Date())[0]
  const { match: live, race } = useLive(liveEv)
  /** Pas encore de résultat dans les données du matin : celui du direct */
  const liveScore = (id: string) => (liveEv?.id === id && live && (live.state === 'in' || live.state === 'post') ? `${live.home.score}–${live.away.score}` : undefined)
  /** « 🔴 Tour 23 : Verstappen, Piastri, Norris » */
  const liveRace = (id: string) => (liveEv?.id === id && race?.rows.length && (race.state === 'in' || race.state === 'post') ? `${race.state === 'in' ? `🔴 ${race.lap ? `Tour ${race.lap}` : 'En direct'}` : '🏁 Arrivée'} : ${race.rows.slice(0, 3).map((r) => r.short).join(', ')}` : undefined)
  const { create, tap } = useItemEditor()
  const toPhone = (i: { id: string; start: string }) => new Date(i.start) > new Date() && <ToCalendarLink onClick={() => create('iphone', undefined, { event: i.id })} />
  const byId = new Map(sports.map((s) => [s.id, s]))
  const row = (i: (typeof items)[number]) => {
    const ev = byId.get(i.id)
    if (i.veiled) return <ItemRow key={i.id} dated item={i} onClick={tap(i)} />
    // Autant de maps que la somme du score (les vieilles données Valorant contenaient aussi les stats des joueurs)
    const sc = ev?.result?.match(/^(\d+)–(\d+)$/)
    // Un score s'affiche en grand à part ; « P1 Russell » reste dans le détail
    const detail = detailOf(i.bits, sc ? ['result'] : [])
    const maps = sc ? ev?.maps?.slice(0, +sc[1] + +sc[2]) : ev?.maps
    if (section === 'esport' && maps?.length) return (
      <div key={i.id}>
        <ItemRow dated score={sc ? ev?.result : undefined} item={{ ...i, detail: `${detail} · ${open === i.id ? '▾' : '▸'} ${maps.length} map${maps.length > 1 ? 's' : ''}` }} onClick={() => setOpen(open === i.id ? null : i.id)} />
        {open === i.id && (
          <ul className="maps">
            {maps.map(([m, a, b], k) => (
              <li key={k} className={a > b ? 'win' : 'loss'}>
                <span>{a > b ? '✅' : '❌'} Map {k + 1} · {m}</span>
                <strong>{a}–{b}</strong>
              </li>
            ))}
            <li className="total"><span>Résultat final</span><strong>{byId.get(i.id)?.result}</strong></li>
          </ul>
        )}
      </div>
    )
    return section === 'foot' ? (
      <div key={i.id}>
        <ItemRow dated score={sc ? ev?.result : liveScore(i.id)} item={{ ...i, detail: `${liveScore(i.id) && live?.state === 'in' ? `🔴 ${live.clock || 'En direct'} · ` : ''}${detail} · ${open === i.id ? '▾' : '▸'} compos` }} onClick={() => setOpen(open === i.id ? null : i.id)} />
        {open === i.id && <Lineup start={i.start} />}
        {open === i.id && toPhone(i)}
      </div>
    ) : (
      <div key={i.id}>
        <ItemRow dated score={sc ? ev?.result : undefined} item={{ ...i, detail: [detail, liveRace(i.id), ev?.sessions && toPhone(i) && `${open === i.id ? '▾' : '▸'} le week-end`].filter(Boolean).join(' · ') }} onClick={toPhone(i) ? () => setOpen(open === i.id ? null : i.id) : undefined} />
        {open === i.id && toPhone(i) && <>{ev && <Weekend race={ev} />}{toPhone(i)}</>}
      </div>
    )
  }
  const mine = sports.filter((s) => s.section === section)
  const tags = [...new Set(mine.map((s) => s.tag).filter(Boolean))] as string[]
  const shown = mine.filter((s) => tag === 'all' || s.tag === tag)
  const now = new Date().toISOString()
  // Qualifs et sprint sont dans le programme de leur course, pas sur leur propre ligne
  const items = buildAgenda({ sports: shown }).items.filter((i) => !i.of)
  const upcoming = items.filter((i) => i.start >= now)
  const past = items.filter((i) => i.start < now).reverse()
  const open = touched === undefined ? upcoming.find((i) => byId.get(i.id)?.sessions)?.id : touched

  const views: [typeof view, string][] = section === 'foot'
    ? [['matchs', 'Matchs'], ['classements', 'Classements'], ['coupes', 'Coupes'], ['psg', 'Forme'], ['actus', 'Actus']]
    : section === 'moto' ? [['matchs', 'Courses'], ['classements', 'Classements']] : []
  const tabs = views.length > 0 && <Tabs options={views} value={view} onChange={setView} />
  if (view !== 'matchs') return (
    <>
      {tabs}
      <SpoilGate key={view} section={section}>{section === 'moto' ? <MotoStats /> : <FootStats view={view} />}</SpoilGate>
    </>
  )

  // Pas lu : on le dit, sans prétendre qu'il n'y a rien
  if (!sportsUpdatedAt) return <>{tabs}{sportsDown ? <SportsDown /> : <Empty>Chargement…</Empty>}</>

  return (
    <>
      {tabs}
      {tags.length > 1 && (
        <div className="chips">
          {['all', ...tags].map((t) => (
            <button key={t} className={t === tag ? 'on' : ''} onClick={() => setTag(t)}>
              {t === 'all' ? 'Tout' : t}
            </button>
          ))}
        </div>
      )}
      <h2 className="day">À venir</h2>
      {upcoming.length ? <ul className="list">{(all ? upcoming : upcoming.slice(0, FIRST)).map(row)}</ul> : <Empty>Aucun événement à venir.</Empty>}
      {!all && upcoming.length > FIRST && <button type="button" className="fil-week" onClick={() => setAll(true)}>Voir le reste ({upcoming.length - FIRST})</button>}
      {section !== 'esport' && <Pronos section={section} />}
      <h2 className="day">Résultats</h2>
      <SpoilSwitch short />
      <RevealAll ids={past.filter((i) => i.veiled).map((i) => i.id)} />
      {past.length ? <ul className="list">{past.map(row)}</ul> : <Empty>Pas encore de résultats.</Empty>}
      <p className="muted">Mis à jour le {dayLabel(new Date(sportsUpdatedAt))}</p>
    </>
  )
}
