// « Ton profil parfum » (Parfums › Mes habitudes) : familles, notes, maisons, ce qui manque, et l'affiche à partager.
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { FAMILIES, perfumeProfile } from '../perfumes/profile'
import { drawPoster } from '../perfumes/poster'
import type { CatalogEntry } from '../perfumes/reconcile'
import { sendImage } from '../sendLink'

export function PerfumeProfileCard({ catalog }: { catalog: CatalogEntry[] }) {
  const { data } = useStore()
  const [msg, setMsg] = useState<string>()
  const p = useMemo(() => perfumeProfile(data.perfumes, data.perfumeLog, catalog), [data.perfumes, data.perfumeLog, catalog])
  if (!p) return null
  const main = FAMILIES[p.families[0].family], shown = p.families.filter((f) => f.part >= 0.03), top = p.families.slice(0, 4).filter((f) => f.part > 0)
  const share = async () => { try { setMsg(await sendImage(await drawPoster(p), 'mon-profil-parfum.png')) } catch (e) { setMsg(`⚠️ ${(e as Error).message}`) } }
  return (
    <>
      <section className="board profil" style={{ '--c': main.color } as React.CSSProperties}>
        <div className="profil-in">
          <span className="board-kicker">🧬 Ton profil parfum</span>
          <strong>{p.title}</strong>
          <div className="mix" aria-hidden="true">{shown.map((f) => <i key={f.family} style={{ flexGrow: f.part * 100, background: FAMILIES[f.family].color }} />)}</div>
          <ul className="mix-legend">{top.map((f) => <li key={f.family}><i style={{ background: FAMILIES[f.family].color }} /><b>{Math.round(f.part * 100)} %</b>{FAMILIES[f.family].name}</li>)}</ul>
          <dl>
            <div><dt>Tes notes</dt><dd>{p.notes.map((n) => n.name).join(', ')}</dd></div>
            {p.houses.length > 0 && <div><dt>{p.houses.length > 1 ? 'Tes maisons' : 'Ta maison'}</dt><dd>{p.houses.map((h) => h.name).join(', ')}</dd></div>}
            {p.nose && <div><dt>Ton nez préféré</dt><dd>{p.nose}</dd></div>}
          </dl>
          <button type="button" onClick={() => void share()}>Partager l’affiche</button>
          {msg && <small role="status">{msg}</small>}
        </div>
      </section>
      {(p.missing.length > 0 || p.seasons.length > 0) && <>
        <h2 className="day">Ce qu’il manque à ta collection</h2>
        <ul className="tasks">
          {p.missing.map((m) => <li key={m.family}><span aria-hidden="true">{FAMILIES[m.family].icon}</span><span className="grow"><b>{FAMILIES[m.family].name}</b><small className="muted block">{m.idea ? `À sentir : ${m.idea.name}, ${m.idea.brand}` : 'Presque absent chez toi'}</small></span></li>)}
          {p.seasons.length > 0 && <li><span aria-hidden="true">📅</span><span className="grow"><b>{p.seasons.join(', ')}</b><small className="muted block">Aucun parfum classé pour {p.seasons.length > 1 ? 'ces saisons' : 'cette saison'}</small></span></li>}
        </ul>
      </>}
    </>
  )
}
