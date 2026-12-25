// Prono : score d'un match du PSG, ou podium d'un GP de F1. Fermé au coup d'envoi.
import { useState } from 'react'
import { useStore } from '../store'
import { useMinute } from '../clock'
import { useDataFile } from '../dataFile'
import { Stepper } from '../components'
import { kindOf, usePredictions } from '../predictions'
import type { SportEvent, StatsFile } from '../types'

export const eventWhen = (e: { start: string; allDay?: boolean }) => new Date(e.start).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(e.allDay ? {} : { hour: '2-digit', minute: '2-digit' }) })
export const teams = (title: string) => { const [a, b] = title.split(/\s[–-]\s/); return [a ?? 'Domicile', b ?? 'Extérieur'] }

function Score({ e, onDone }: { e: SportEvent; onDone: () => void }) {
  const { of, save } = usePredictions()
  const old = of(e.id)?.score
  const [s, setS] = useState<[number, number]>(old ?? [0, 0])
  return (
    <form className="form" onSubmit={(x) => { x.preventDefault(); save({ id: e.id, kind: 'psg', title: e.title, start: e.start, score: s }); onDone() }}>
      {teams(e.title).map((t, i) => (
        <div key={i} className="stepper-line"><b className="team">{t}</b><Stepper label={`Buts de ${t}`} value={s[i]} max={20} onChange={(n) => setS(i ? [s[0], n] : [n, s[1]])} /></div>
      ))}
      <p className="muted">3 points pour le score exact, 2 pour le bon écart, 1 pour le bon résultat.</p>
      <button>{old ? 'Changer mon prono' : 'Valider mon prono'}</button>
    </form>
  )
}

function Podium({ e, onDone }: { e: SportEvent; onDone: () => void }) {
  const { of, save } = usePredictions()
  const { data: stats, failed } = useDataFile<StatsFile>('stats.json')
  const [p, setP] = useState<string[]>(of(e.id)?.podium ?? ['', '', ''])
  const grid = stats?.f1?.grid ?? stats?.f1?.drivers.map((d) => d.name) ?? []
  const names = [...new Set([...grid, ...p.filter(Boolean)])]
  if (!names.length) return <p className="empty">{failed || stats ? 'La liste des pilotes n’est pas encore disponible. Réessaie demain.' : 'Lecture des pilotes…'}</p>
  return (
    <form className="form" onSubmit={(x) => { x.preventDefault(); if (p.every(Boolean)) { save({ id: e.id, kind: 'gp', title: e.title, start: e.start, podium: p }); onDone() } }}>
      {['🥇 Premier', '🥈 Deuxième', '🥉 Troisième'].map((l, i) => (
        <label key={l} className="muted">{l}
          <select value={p[i]} onChange={(x) => setP(p.map((y, k) => (k === i ? x.target.value : y)))}>
            <option value="">Choisis un pilote</option>
            {names.filter((n) => n === p[i] || !p.includes(n)).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      ))}
      <p className="muted">2 points par pilote à sa place, 1 s’il est sur le podium à une autre place.</p>
      <button disabled={!p.every(Boolean)}>{of(e.id) ? 'Changer mon prono' : 'Valider mon prono'}</button>
    </form>
  )
}

export function PredictForm({ id, onDone }: { id?: string; onDone: () => void }) {
  const { sports } = useStore()
  useMinute()
  const e = sports.find((x) => x.id === id), kind = e && kindOf(e)
  if (!e || !kind) return <p className="empty">Cet événement n’est plus au calendrier.</p>
  const late = new Date(e.start) <= new Date()
  return (
    <>
      <h2>🔮 {e.title}</h2>
      <p className="muted">{eventWhen(e)}</p>
      {late ? <p className="empty">Trop tard, c’est parti ! Rendez-vous au prochain.</p> : kind === 'psg' ? <Score e={e} onDone={onDone} /> : <Podium e={e} onDone={onDone} />}
    </>
  )
}
