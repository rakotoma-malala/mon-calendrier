// « Ta story du jour » : l'image en direct, ce qu'on y met, et le partage. Règles : `src/story.ts` ; dessin : `src/storyPoster.ts`.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { useToday } from '../clock'
import { useWeather } from '../useWeather'
import { useItemEditor, type NewKind } from '../ItemEditor'
import { skyOf } from '../pages/home/Sky'
import { sendImage } from '../sendLink'
import { STORY, STORY_MAX, storyItems, storyShown, type StoryKey } from '../story'
import { drawStory } from '../storyPoster'
import { flip } from './HomeSettings'

/** Ce qui manque et se note en deux secondes */
const FILL: [StoryKey, NewKind, string][] = [['parfum', 'parfum', '🌸 Parfum du jour'], ['tenue', 'tenue', '👟 Tenue du jour'], ['mot', 'mot', '📝 Mot du jour']]

export function StorySheet() {
  const { data, sports, update } = useStore()
  const { create } = useItemEditor()
  const { city, weather } = useWeather()
  const day = useToday(), box = useRef<HTMLDivElement>(null), poster = useRef<HTMLCanvasElement>(undefined)
  const [msg, setMsg] = useState<string>()
  const { items, shown, hide } = useMemo(() => { const all = storyItems(data, sports, day), off = data.story?.hide ?? []; return { items: all, shown: storyShown(all, off), hide: off } }, [data, sports, day])
  const code = weather?.now.code
  // L'image est prête avant qu'on touche « Partager » : l'iPhone n'ouvre la feuille que juste après un toucher
  useEffect(() => {
    if (!shown.length) return
    let old = false
    void drawStory(day, shown, skyOf(new Date(), city, code)).then((c) => {
      if (old || !box.current) return
      poster.current = c
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Aperçu : ${shown.map((x) => STORY[x.k].pick.toLowerCase()).join(', ')}`)
      box.current.replaceChildren(c)
    })
    return () => { old = true }
  }, [day, shown, city, code])
  const share = async () => { if (poster.current) try { setMsg(await sendImage(poster.current, `ma-story-${day}.png`)) } catch (e) { setMsg(`⚠️ ${(e as Error).message}`) } }
  const missing = FILL.filter(([k]) => !items.some((x) => x.k === k))
  return (
    <div className="form story-sheet">
      <h2>Ta story du jour</h2>
      {shown.length ? <div ref={box} className="story-view" /> : <p className="empty">{items.length ? 'Coche au moins une chose à montrer.' : 'Note ton parfum ou ta tenue, et ta story se dessine toute seule.'}</p>}
      {shown.length > 0 && <button type="button" className="primary" onClick={() => void share()}>Partager</button>}
      {msg && <p className="muted center" role="status">{msg}</p>}
      {items.length > 0 && <>
        <h3>Dessus, tu mets</h3>
        <div className="chips wrap">{items.map((x) => { const on = !hide.includes(x.k); return <button type="button" key={x.k} className={on ? 'on' : ''} aria-pressed={on} onClick={() => update((d) => ({ ...d, story: { hide: flip(d.story?.hide ?? [], x.k) } }))}>{STORY[x.k].pick}</button> })}</div>
        {items.length - hide.filter((k) => items.some((x) => x.k === k)).length > STORY_MAX && <p className="muted">Quatre sujets au plus : enlève-en un pour montrer le suivant.</p>}
      </>}
      {missing.length > 0 && <><h3>À ajouter</h3><div className="chips wrap">{missing.map(([k, kind, label]) => <button type="button" key={k} onClick={() => create(kind)}>{label}</button>)}</div></>}
      <p className="muted">Ton budget, ton travail, tes rendez-vous et ta ville n’y sont jamais. Rien ne part tant que tu n’as pas touché « Partager ».</p>
    </div>
  )
}
