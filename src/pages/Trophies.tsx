// Vitrine des trophées (Rétro › Trophées) et ligne de l'accueil quand un nouveau tombe.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { useNav } from '../nav'
import { useToday } from '../clock'
import { keyToDate } from '../dates'
import { Rain } from '../Rain'
import { Nudge } from './home/Nudge'
import { trophyStates, type Trophy } from '../trophies'

const n = (x: number) => x.toLocaleString('fr-FR')

export default function Trophies() {
  const { data } = useStore()
  const day = useToday(), all = trophyStates(data, day)
  const got = all.filter((s) => s.at).sort((a, b) => b.at!.localeCompare(a.at!))
  // Les plus proches d'abord : c'est ce qui donne envie
  const left = all.filter((s) => !s.at).sort((a, b) => Number(!!a.t.secret) - Number(!!b.t.secret) || b.value / b.t.goal - a.value / a.t.goal)
  return (
    <>
      <p className="cups-total"><b>{got.length}</b> sur {all.length}</p>
      {got.length > 0 && <ul className="cups">{got.map(({ t, at }) => (
        <li key={t.id}><span className="cup" aria-hidden="true">{t.icon}</span><b>{t.name}</b><small>{t.what}</small><small>{keyToDate(at!).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</small></li>
      ))}</ul>}
      {left.length > 0 && <><h2 className="day">À décrocher</h2><ul className="tasks goals">{left.map(({ t, value }) => (
        <li key={t.id}>
          <span className="grow"><b>{t.secret ? 'Trophée secret' : t.name}</b><small>{t.secret ? 'À toi de trouver' : t.what}</small>{!t.secret && <span className="bar" aria-hidden="true"><i style={{ width: `${(value / t.goal) * 100}%` }} /></span>}</span>
          {!t.secret && <span className="muted">{n(value)} sur {n(t.goal)}</span>}
        </li>
      ))}</ul></>}
    </>
  )
}

/** Trophées déjà arrosés depuis l'ouverture de l'app : revenir sur l'accueil ne relance pas la pluie */
const rained = new Set<string>()

export function TrophyCard({ won: l }: { won: Trophy[] }) {
  const { update } = useStore()
  const { go } = useNav()
  const ids = l.map((t) => t.id).join()
  const card = useRef<HTMLLIElement>(null)
  const [rain, setRain] = useState(false)
  // La pluie attend que la ligne soit à l'écran : plus haut, on ne saurait pas ce qu'elle fête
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
      <Nudge ref={card} icon="trophee" title={l.length > 1 ? `${l.length} trophées débloqués` : l[0].name} onClick={see}
        detail={l.length > 1 ? l.slice(0, 3).map((t) => t.name).join(', ') + (l.length > 3 ? '…' : '') : `Trophée débloqué · ${l[0].what}`} />
      {rain && <Rain emoji="🏆" />}
    </>
  )
}
