import { useRef, useState } from 'react'
import { exportData, readImport, storage, useStore } from '../store'
import { GROUPS, SECTIONS, sectionById, shownSections } from '../sections'
import { tileOf } from '../tiles'
import { useAgenda } from '../useAgenda'
import { Empty, Header } from '../components'
import type { Section, SectionId } from '../types'
import { dayLabel, keyToDate, today } from '../dates'
import { useNav } from '../nav'
import { useItemEditor } from '../ItemEditor'
import { useLivery } from '../useLivery'
import { paintOf } from '../livery'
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
            <button className="found" style={{ '--c': s.color } as React.CSSProperties} onClick={editor.tap({ ...f, start: f.date })}>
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
      alert("Ce fichier n'est pas une sauvegarde valide.")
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
      <h2 className="day">Sauvegarde</h2>
      <p className="muted">
        Tes données restent sur ce téléphone. Exporte‑les régulièrement dans iCloud Drive.{' '}
        <b>{days === undefined ? 'Aucun export noté pour l’instant.' : days <= 0 ? 'Dernier export : aujourd’hui.' : `Dernier export : il y a ${days} jour${days > 1 ? 's' : ''}.`}</b>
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

export default function Garage() {
  const { section, openSection, back } = useNav()
  const [text, setText] = useState('')
  const [edit, setEdit] = useState(false)
  const { layout, set } = useLayout(), hidden = layout.sections
  const { data } = useStore(), agenda = useAgenda()
  const { create } = useItemEditor(), { livery } = useLivery()

  if (section) return (
    <div className="section-page" style={{ '--c': sectionById(section).color } as React.CSSProperties}>
      <header className="section-head">
        <button type="button" className="round" aria-label="Retour" onClick={back}><Icon name="left" size={24} /></button>
        <h1>{sectionById(section).label}</h1>
      </header>
      <Page id={section} />
    </div>
  )
  const now = new Date()
  /** Le nom, et ce qui s'y passe en ce moment (`tileOf`) ; pendant le choix : affichée ou masquée */
  const row = (s: Section) => {
    const off = hidden.includes(s.id), t = tileOf(s.id, { data, agenda, now })
    return (
      <li key={s.id}>
        <button type="button" data-section={s.id} className={`index-row${edit && off ? ' off' : ''}`} aria-pressed={edit ? !off : undefined}
          onClick={() => (edit ? set({ sections: flip(hidden, s.id) }) : openSection(s.id))}>
          <Icon name={s.id} size={24} />
          <span className="grow"><b>{s.label}</b><small>{edit ? (off ? 'Masquée' : 'Affichée') : [t.main, t.small].filter(Boolean).join(' · ')}</small></span>
          {!edit && <span className="jr-caret" aria-hidden="true">›</span>}
        </button>
      </li>
    )
  }
  return (
    <>
      <Header title="Garage" />
      <div className="search-box"><Icon name="search" size={20} /><input className="search" type="search" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="search" aria-label="Chercher partout" placeholder="Chercher partout" /></div>
      {text.trim().length > 1 ? <Results text={text} /> : (
        <>
          {GROUPS.map(([group, label]) => {
            const list = (edit ? SECTIONS : shownSections(layout)).filter((s) => s.group === group)
            return list.length > 0 && <section key={group}><h2 className="day">{label}</h2><ul className="index">{list.map(row)}</ul></section>
          })}
          {edit && <p className="muted">Touche une section pour la masquer ou la remettre. Rien n’est effacé : ce qu’elle contient reste dans le calendrier et la recherche.</p>}
          {!edit && hidden.length > 0 && (
            <details className="card"><summary className="muted">Sections masquées ({hidden.length})</summary>
              <div className="chips">{SECTIONS.filter((s) => hidden.includes(s.id)).map((s) => <button key={s.id} onClick={() => openSection(s.id)}>{s.label}</button>)}</div>
            </details>
          )}
          {edit ? <button className="add-wide primary" onClick={() => setEdit(false)}>Terminé</button> : (
            <section>
              <h2 className="day">Réglages</h2>
              <ul className="index">
                <li><button type="button" className="index-row" onClick={() => create('livree')}><Icon name="brush" size={24} /><span className="grow"><b>Ta livrée</b><small>{livery.name}</small></span><i className="paint" style={{ background: paintOf(livery) }} aria-hidden="true" /></button></li>
                <li><button type="button" className="index-row" onClick={() => setEdit(true)}><Icon name="gear" size={24} /><span className="grow"><b>Choisir ce qui s’affiche ici</b></span><span className="jr-caret" aria-hidden="true">›</span></button></li>
              </ul>
            </section>
          )}
          <Backup />
        </>
      )}
    </>
  )
}
