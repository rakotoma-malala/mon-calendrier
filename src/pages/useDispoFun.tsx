// Tous les easter eggs de la page partagée : gestes, minuteries, pluie, mode GP, mascotte.
// La page fournit ce qui est saisi et l'humeur de base ; elle reçoit des éléments prêts à afficher.
import { useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react'
import { KONAMI_LENGTH, konamiStep, MASCOT, pick, rollMask, swipe, UNICORN, wordEgg, type Mood } from '../fun'

/** Pluie d'emojis */
function Rain({ emoji }: { emoji: string }) {
  const [drops] = useState(() => Array.from({ length: 28 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.8, s: 0.8 + Math.random() * 0.8 })))
  return <div className="rain" aria-hidden>{drops.map((p) => <span key={p.i} style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, fontSize: `${p.s * 24}px` }}>{emoji}</span>)}</div>
}

export function useDispoFun({ name, message, nick }: { name: string; message: string; nick: string }) {
  const [rain, setRain] = useState<{ emoji: string; n: number }>()
  const [gp, setGp] = useState(false)
  const [mood, setMood] = useState<Mood>()
  const [mask, setMask] = useState<string>()
  const [drop, setDrop] = useState(0)
  const [asleep, setAsleep] = useState(false)
  const [toast, setToast] = useState<string>()
  const taps = useRef(0)
  const konami = useRef(0)
  const touch = useRef<{ x: number; y: number } | undefined>(undefined)
  const maskN = useRef(0)
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const faceY = useRef<number | undefined>(undefined)
  const firedWord = useRef<string | undefined>(undefined)

  const party = (emoji: string) => { setRain({ emoji, n: Date.now() }); setTimeout(() => setRain(undefined), 3500) }
  const flash = (m: Mood) => { setMood(m); setTimeout(() => setMood(undefined), 4000) }
  const say = (m: string) => { setToast(m); setTimeout(() => setToast((x) => (x === m ? undefined : x)), 4000) }

  // Mots magiques : effet une seule fois par mot
  const word = wordEgg(`${name} ${message}`, nick)
  useEffect(() => {
    if (!word || firedWord.current === word.msg) return
    firedWord.current = word.msg
    if (word.rain) party(word.rain)
    if (word.gp) setGp(true)
  }, [word?.msg]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sieste après 1 min sans rien
  useEffect(() => {
    let t = setTimeout(() => setAsleep(true), 60000)
    const wake = () => { setAsleep(false); clearTimeout(t); t = setTimeout(() => setAsleep(true), 60000) }
    const evs = ['pointerdown', 'keydown', 'scroll'] as const
    evs.forEach((e) => window.addEventListener(e, wake, { passive: true }))
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, wake)) }
  }, [])

  /** Gestes sur toute la page : code tactile, tirer en haut */
  const pageTouch = {
    onTouchStart: (ev: TouchEvent) => { const p = ev.touches[0]; touch.current = { x: p.clientX, y: p.clientY } },
    onTouchEnd: (ev: TouchEvent) => {
      const a = touch.current, p = ev.changedTouches[0]
      if (!a) return
      if (window.scrollY <= 0 && a.y < 220 && p.clientY - a.y > 140) say('Tu cherches quoi là-haut ? 👀')
      konami.current = konamiStep(konami.current, swipe(p.clientX - a.x, p.clientY - a.y))
      if (konami.current === KONAMI_LENGTH) { konami.current = 0; setGp((g) => !g); party('🏁') }
    },
  }

  /** 7 taps sur l'en-tête */
  const tapHero = () => { if (++taps.current % 7 === 0) party(pick(['⭐', '🏎️', '🧱', '🌸', '💙'])) }

  /** Mascotte : appui long = masque (licorne rare), glisser vers le bas = chute, toucher = réveil */
  // Fonction de rendu (pas un composant) : l'élément n'est pas recréé à chaque rendu, l'appui long survit
  const mascot = (base: Mood) => {
    const face = asleep ? '😴' : mask ?? MASCOT[mood ?? base]
    return (
      <div key={drop} className={`dispo-face${drop ? ' drop' : ''}`}
        onPointerDown={(ev: PointerEvent<HTMLDivElement>) => {
          ev.stopPropagation()
          ev.currentTarget.setPointerCapture(ev.pointerId)
          faceY.current = ev.clientY
          press.current = setTimeout(() => {
            const m = rollMask(maskN.current++)
            setMask(m)
            if (m === UNICORN) { say('Tu as trouvé la licorne, fais une capture ! 🦄✨'); party('🦄') }
          }, 500)
        }}
        onPointerUp={(ev) => {
          clearTimeout(press.current)
          if (faceY.current !== undefined && ev.clientY - faceY.current > 60) { setDrop(Date.now()); say('Aïe 🤕') }
          faceY.current = undefined
        }}
        onPointerCancel={() => clearTimeout(press.current)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { e.stopPropagation(); setAsleep(false) }}>
        {face}{asleep && <small className="zzz">💤</small>}
      </div>
    )
  }

  return {
    gp, party, flash, mascot, pageTouch, tapHero,
    /** Message du mot magique tapé (à afficher sous le formulaire) */
    wordMsg: word?.msg,
    overlay: (
      <>
        {rain && <Rain key={rain.n} emoji={rain.emoji} />}
      </>
    ),
    toast: toast && <p className="egg-toast">{toast}</p>,
  }
}
