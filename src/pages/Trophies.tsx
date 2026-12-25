// Vitrine des trophées (Récap › Trophées) et carte de l'accueil quand un nouveau tombe.
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { useNav } from '../nav'
import { useToday } from '../clock'
import { keyToDate } from '../dates'
import { Rain } from '../Rain'
import { toCelebrate, trophyStates, type TrophyState } from '../trophies'

const n = (x: number) => x.toLocaleString('fr-FR')

export default function Trophies() {
  const { data } = useStore()
  const day = useToday(), all = trophyStates(data, day)
  const got = all.filter((s) => s.at).sort((a, b) => b.at!.localeCompare(a.at!))
  // Les plus proches d'abord : c'est ce qui donne envie
  const left = all.filter((s) => !s.at).sort((a, b) => Number(!!a.t.secret) - Number(!!b.t.secret) || b.value / b.t.goal - a.value / a.t.goal)
  const card = ({ t, value, at }: TrophyState) => {
    const hidden = t.secret && !at
    return (
      <li key={t.id} className={at ? 'got' : ''}>
        <span className="cup" aria-hidden="true">{hidden ? '❔' : t.icon}</span>
        <b>{hidden ? 'Trophée secret' : t.name}</b>
        <small>{hidden ? 'À toi de trouver' : t.what}</small>
        {at ? <small className="cup-date">{keyToDate(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</small>
          : !hidden && <><span className="bar" aria-hidden="true"><i style={{ width: `${(value / t.goal) * 100}%` }} /></span><small>{n(value)} / {n(t.goal)}</small></>}
      </li>
    )
  }
  return (
    <>
      <p className="cups-total"><b>{got.length}</b> sur {all.length}</p>
      {got.length > 0 && <ul className="cups">{got.map(card)}</ul>}
      {left.length > 0 && <><h2 className="day">À décrocher</h2><ul className="cups">{left.map(card)}</ul></>}
    </>
  )
}

/** Trophées déjà arrosés depuis l'ouverture de l'app : revenir sur l'accueil ne relance pas la pluie */
const rained = new Set<string>()

export function TrophyCard() {
  const { data, update } = useStore()
  const { go } = useNav()
  const l = toCelebrate(data), ids = l.map((t) => t.id).join()
  const [fresh] = useState(() => new Set(rained))
  useEffect(() => { ids.split(',').forEach((x) => rained.add(x)) }, [ids])
  if (!l.length) return null
  const see = () => { update((d) => ({ ...d, trophies: Object.fromEntries(Object.entries(d.trophies).map(([k, x]) => [k, { ...x, seen: true }])) })); go('recap', 'trophees') }
  return (
    <>
      <button type="button" className="board year-card" style={{ '--c': '#c98a12' } as React.CSSProperties} onClick={see}>
        <span className="board-in">
          <span className="board-text"><span className="board-kicker">🏆 {l.length > 1 ? `${l.length} trophées débloqués` : 'Trophée débloqué'}</span><strong>{l.length > 1 ? l.slice(0, 3).map((t) => t.name).join(', ') + (l.length > 3 ? '…' : '') : l[0].name}</strong>{l.length === 1 && <small>{l[0].what}</small>}</span>
          <b className="board-time" aria-hidden="true">{l[0].icon}</b>
        </span>
      </button>
      {l.some((t) => !fresh.has(t.id)) && <Rain emoji="🏆" />}
    </>
  )
}
