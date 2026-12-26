// Le ciel derrière la page partagée : le décor de l'app (`src/decor/`), sans météo (la page ne sait pas où est le propriétaire).
// Un dégradé s'affiche tout de suite ; la 3D arrive après, la page ne l'attend jamais, et s'en passe hors ligne.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flatSky, inksOf, SKY_TOP } from '../../decor/palette'
import type { Scene } from '../../decor/scene'
import type { Stage } from '../../decor/stage'
import { momentOf, type Phase } from '../../sky'

/** Téléphone en mode sombre : la nuit tombe, quelle que soit l'heure */
function useDark() {
  const q = useMemo(() => matchMedia('(prefers-color-scheme: dark)'), []), [on, setOn] = useState(q.matches)
  useEffect(() => { const flip = () => setOn(q.matches); q.addEventListener('change', flip); return () => q.removeEventListener('change', flip) }, [q])
  return on
}

/** `night` : il fait nuit quand même (salle de concert du VIP) */
export function Sky({ scene, night }: { scene: Scene; night: boolean }) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), [round, setRound] = useState(0)
  const dark = useDark(), phase: Phase = night || dark ? 'nuit' : momentOf(new Date()).phase, inks = useMemo(() => inksOf(phase, 'clair'), [phase])
  const now = useRef({ scene, phase, inks })
  useLayoutEffect(() => { now.current = { scene, phase, inks } })

  // Une toile neuve à chaque fois que l'iPhone reprend la carte graphique (page longtemps en arrière-plan)
  useEffect(() => {
    const canvas = document.createElement('canvas'), again = () => setRound((n) => n + 1)
    host.current!.append(canvas)
    let live = true
    import('../../decor/stage').then(({ createStage }) => {
      if (!live) return
      const s = stage.current = createStage(canvas, { onCity: () => {}, onLost: () => (document.hidden ? document.addEventListener('visibilitychange', again, { once: true }) : setTimeout(again, 300)) })
      s?.sky(now.current.phase, 'clair', now.current.inks)
      s?.show(now.current.scene)
    }, () => {})
    return () => { live = false; stage.current?.destroy(); stage.current = null; canvas.remove() }
  }, [round])
  useEffect(() => stage.current?.sky(phase, 'clair', inks), [phase, inks])
  const key = JSON.stringify(scene)
  useEffect(() => stage.current?.show(now.current.scene), [key])

  // Posé sur <html> : le rebond du défilement et la barre du navigateur prennent la couleur du ciel
  useLayoutEffect(() => {
    const el = document.documentElement, vars = { '--sky-ink': inks.top, '--edge-sky': inks.edge, '--flat': flatSky(phase, 'clair') }
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v)
    el.classList.add('plein-ciel')
    const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')], before = bars.map((m) => m.content)
    bars.forEach((m) => { m.content = SKY_TOP[phase] })
    return () => { for (const k of Object.keys(vars)) el.style.removeProperty(k); el.classList.remove('plein-ciel'); bars.forEach((m, i) => { m.content = before[i] }) }
  }, [phase, inks])
  return <div ref={host} className="decor" aria-hidden="true" />
}
