// Vitrine des trophées (Récap › Trophées) et carte de l'accueil quand un nouveau tombe.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { useNav } from '../nav'
import { useToday } from '../clock'
import { keyToDate } from '../dates'
import { Rain } from '../Rain'
import { trophyStates, type Trophy, type TrophyState } from '../trophies'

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

export function TrophyCard({ won: l }: { won: Trophy[] }) {
  const { update } = useStore()
  const { go } = useNav()
  const ids = l.map((t) => t.id).join()
  const card = useRef<HTMLButtonElement>(null)
  const [rain, setRain] = useState(false)
  // La pluie attend que la carte soit à l'écran : plus haut, on ne saurait pas ce qu'elle fête
  useEffect(() => {
    const fresh = ids.split(',').filter((x) => !rained.has(x))
    if (!fresh.length || !card.current) return
    const eye = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      fresh.forEach((x) => rained.add(x))
      setRain(true)
      eye.disconnect()
    }, { threshold: 0.6 })
    eye.observe(card.current)
    return () => eye.disconnect()
  }, [ids])
  const see = () => { update((d) => ({ ...d, trophies: Object.fromEntries(Object.entries(d.trophies).map(([k, x]) => [k, { ...x, seen: true }])) })); go('recap', 'trophees') }
  return (
    <>
      <button ref={card} type="button" className="board year-card" style={{ '--c': '#c98a12' } as React.CSSProperties} onClick={see}>
        <span className="board-in">
          <span className="board-text"><span className="board-kicker">🏆 {l.length > 1 ? `${l.length} trophées débloqués` : 'Trophée débloqué'}</span><strong>{l.length > 1 ? l.slice(0, 3).map((t) => t.name).join(', ') + (l.length > 3 ? '…' : '') : l[0].name}</strong>{l.length === 1 && <small>{l[0].what}</small>}</span>
          <b className="board-time" aria-hidden="true">{l[0].icon}</b>
        </span>
      </button>
      {rain && <Rain emoji="🏆" />}
    </>
  )
}
