import { useRef, useState } from 'react'
import { exportData, readImport, useStore } from '../store'
import { SECTIONS, sectionById } from '../sections'
import { Header } from '../components'
import type { SectionId } from '../types'
import SportSection from './SportSection'
import Medias from './Medias'
import Sorties from './Sorties'
import Travail from './Travail'
import Jeux from './Jeux'
import Parfums from './Parfums'
import Lego from './Lego'
import Budget from './Budget'

export default function Sections() {
  const [open, setOpen] = useState<SectionId | null>(null)
  const { data, update } = useStore()
  const file = useRef<HTMLInputElement>(null)

  if (open) {
    const back = () => setOpen(null)
    const title = `${sectionById(open).emoji} ${sectionById(open).label}`
    return (
      <>
        <Header title={title} back={back} />
        {open === 'medias' ? <Medias /> : open === 'jeux' ? <Jeux /> : open === 'parfum' ? <Parfums /> : open === 'lego' ? <Lego /> : open === 'budget' ? <Budget /> : open === 'sorties' ? <Sorties /> : open === 'travail' ? <Travail /> : <SportSection section={open} />}
      </>
    )
  }

  const onImport = async (f?: File) => {
    if (!f) return
    try {
      const d = await readImport(f)
      if (confirm('Remplacer toutes tes données par celles du fichier ?')) update(() => d)
    } catch {
      alert("Ce fichier n'est pas une sauvegarde valide.")
    }
  }

  return (
    <>
      <Header title="Sections" />
      <ul className="sections">
        {SECTIONS.map((s) => (
          <li key={s.id}>
            <button style={{ '--c': s.color } as React.CSSProperties} onClick={() => setOpen(s.id)}>
              <span>{s.emoji}</span> {s.label} <span className="chev">›</span>
            </button>
          </li>
        ))}
      </ul>
      <section className="card">
        <h2>Sauvegarde</h2>
        <p className="muted">Tes données restent sur ce téléphone. Exporte‑les régulièrement dans iCloud Drive.</p>
        <div className="row">
          <button onClick={() => exportData(data)}>Exporter</button>
          <span className="muted">Version du {__BUILD__}</span>
          <button onClick={() => file.current?.click()}>Importer</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        </div>
      </section>
    </>
  )
}
