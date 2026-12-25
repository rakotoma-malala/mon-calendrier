// Garage : la ville, un quartier par section ; la page d'une section ; la recherche, la livrée et la sauvegarde.
import { useLayoutEffect, useRef, useState } from 'react'
import { exportData, readImport, storage, useStore } from '../store'
import { SECTIONS, sectionById, shownSections } from '../sections'
import { useAgenda } from '../useAgenda'
import { Empty } from '../components'
import { CarCard } from './garage/CarCard'
import { City } from './garage/City'
import { useScene } from '../decor/Decor'
import { heroOf } from '../decor/hero'
import { cityLots, lotOf } from '../decor/scene'
import { Space } from '../decor/Space'
import { useDataFile } from '../dataFile'
import { useMinute } from '../clock'
import type { SectionId, StatsFile } from '../types'
import { dayLabel, keyToDate, today } from '../dates'
import { useNav } from '../nav'
import { useItemEditor } from '../ItemEditor'
import { searchAll } from '../search'
import { flip, useLayout } from '../forms/HomeSettings'
import { Icon } from '../icons'
import SportSection from './SportSection'
import Medias from './Medias'
import Sorties from './Sorties'
import Travail from './Travail'
import Jeux from './Jeux'
import Parfums from './Parfums'
import Lego from './Lego'
import Budget from './Budget'
import Style from './Style'
import Courses from './Courses'
import Pense from './Pense'
import Lieux from './Lieux'

function Page({ id }: { id: SectionId }) {
  switch (id) {
    case 'medias': return <Medias />
    case 'jeux': return <Jeux />
    case 'parfum': return <Parfums />
    case 'style': return <Style />
    case 'courses': return <Courses />
    case 'pense': return <Pense />
    case 'lieux': return <Lieux />
    case 'lego': return <Lego />
    case 'budget': return <Budget />
    case 'sorties': return <Sorties />
    case 'travail': return <Travail />
    default: return <SportSection key={id} section={id} />
  }
}

const shortDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

function Results({ text }: { text: string }) {
  const { data, sports } = useStore()
  const editor = useItemEditor()
  const found = searchAll(data, sports, text)
  if (!found.length) return <Empty>Rien trouvé pour « {text.trim()} ».</Empty>
  return (
    <ul className="list">
      {found.map((f) => {
        const s = sectionById(f.section)
        return (
          <li key={f.section + f.id}>
            <button className="found" onClick={editor.tap({ ...f, start: f.date })}>
              <span>{f.title}</span>
              <small className="muted">{[s.label, f.date && shortDate(f.date), f.detail].filter(Boolean).join(' · ')}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Backup() {
  const { data, replace } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(storage.lastExport)
  const copies = storage.copies()
  const days = last ? Math.round((keyToDate(today()).getTime() - keyToDate(last).getTime()) / 86400e3) : undefined
  const onImport = async (f?: File) => {
    if (!f) return
    try {
      const d = await readImport(f)
      if (confirm('Remplacer toutes tes données par celles du fichier ?')) replace(d)
    } catch {
      alert("Ce fichier n’est pas une sauvegarde valide.")
    }
    if (file.current) file.current.value = '' // le même fichier peut être rechoisi
  }
  const restore = (day: string) => {
    try {
      const d = storage.readCopy(day)
      if (confirm(`Revenir à tes données du ${dayLabel(keyToDate(day))} ? Ce que tu as saisi depuis sera remplacé.`)) replace(d)
    } catch {
      alert('Cette copie est abîmée.')
    }
  }
  return (
    <section className="card">
      <h2>Sauvegarde</h2>
      <p className="muted">
        Tes données restent sur ce téléphone. Exporte‑les régulièrement dans iCloud Drive.{' '}
        <b>{days === undefined ? 'Aucun export noté pour l’instant.' : days <= 0 ? 'Dernier export : aujourd’hui.' : `Dernier export : il y a ${days} jour${days > 1 ? 's' : ''}${days > 30 ? ' ⚠️' : ''}.`}</b>
      </p>
      <div className="row">
        <button className="grow" onClick={async () => { if (await exportData(data)) setLast(storage.lastExport) }}>Exporter</button>
        <button className="grow" onClick={() => file.current?.click()}>Importer</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
      </div>
      {copies.length > 0 && (
        <details>
          <summary className="muted">Copies automatiques ({copies.length})</summary>
          <ul className="tasks">
            {copies.map((d) => (
              <li key={d}><span className="grow">{dayLabel(keyToDate(d))}</span><button className="link" onClick={() => restore(d)}>Revenir à ce jour</button></li>
            ))}
          </ul>
        </details>
      )}
      <small className="muted">Version du {__BUILD__}</small>
    </section>
  )
}

/** Une section : son objet sort de l'eau, son grand chiffre derrière, puis ce qu'elle contient */
function SectionPage({ id, sub }: { id: SectionId; sub?: string }) {
  const { back } = useNav()
  const { data, sports } = useStore(), agenda = useAgenda(), { data: stats } = useDataFile<StatsFile>('stats.json')
  useMinute()
  const h = heroOf(id, { data, sports, agenda, now: new Date(), stats })
  useScene({ kind: 'section', lot: lotOf(id), object: h.object, word: h.word })
  // Arrivé par un raccourci (« Voir ses dépenses ») : tout de suite au contenu
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (sub) window.scrollTo(0, content.current!.getBoundingClientRect().top + window.scrollY - 70) }, [sub])
  return (
    <div className="section-page">
      <header className="haut">
        <button type="button" className="back" onClick={back}><Icon name="left" size={20} /> Garage</button>
        <h1>{sectionById(id).label}</h1>
      </header>
      <Space word={h.word} />
      <div className="ev"><h2>{h.title}</h2>{h.sub && <p>{h.sub}</p>}</div>
      <div className="content" ref={content}><Page id={id} /></div>
    </div>
  )
}

export default function Garage() {
  const { section, sub } = useNav()
  return section ? <SectionPage key={section} id={section} sub={sub} /> : <Overview />
}

function Overview() {
  const { openSection } = useNav()
  const [text, setText] = useState('')
  const [edit, setEdit] = useState(false)
  const { layout, set } = useLayout(), hidden = layout.sections, shown = shownSections(layout)
  const looking = text.trim().length > 1
  useScene(looking ? { kind: 'ciel' } : { kind: 'ville', lots: cityLots(shown.map((s) => s.id)) })
  return (
    <>
      <header className="top haut">
        <h1>Garage</h1>
        <input className="search" type="search" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="search" aria-label="Chercher partout" placeholder="Chercher partout" />
      </header>
      {looking ? <div className="haut"><Results text={text} /></div> : (
        <>
          <City sections={shown} />
          <CarCard />
          {edit ? (
            <section>
              <h2 className="day">Choisir ce qui s’affiche ici</h2>
              <p className="muted">Touche une section pour la masquer ou la remettre. Rien n’est effacé : ce qu’elle contient reste dans le calendrier et la recherche.</p>
              <ul className="tasks">{SECTIONS.map((s) => <li key={s.id}><label className="check grow"><input type="checkbox" checked={!hidden.includes(s.id)} onChange={() => set({ sections: flip(hidden, s.id) })} /> {s.label}</label></li>)}</ul>
              <button className="add-wide primary" onClick={() => setEdit(false)}>Terminé</button>
            </section>
          ) : (
            <>
              {hidden.length > 0 && (
                <details className="card"><summary className="muted">Sections masquées ({hidden.length})</summary>
                  <div className="chips">{SECTIONS.filter((s) => hidden.includes(s.id)).map((s) => <button key={s.id} onClick={() => openSection(s.id)}>{s.label}</button>)}</div>
                </details>
              )}
              <button className="link customize" onClick={() => setEdit(true)}><Icon name="gear" size={18} /> Choisir ce qui s’affiche ici</button>
            </>
          )}
          <Backup />
        </>
      )}
    </>
  )
}
