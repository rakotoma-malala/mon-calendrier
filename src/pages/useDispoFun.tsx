// Tous les easter eggs de la page partagée : gestes, minuteries, pluie, mode GP, mascotte.
// La page fournit ce qui est saisi et l'humeur de base ; elle reçoit des éléments prêts à afficher.
import { useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react'
import { comeback, dateEgg, fanEgg, KONAMI_LENGTH, konamiStep, LINES, makeWish, marathon, PITY, SCENES, MASCOT, nb, pick, rollMask, room140, SECRET_TOTAL, secretCount, SECRETS, swipe, timeEgg, UNICORN, VIP_LINES, vipName, withGoals, withReaction, withWish, wordEgg, type Mood, type SceneId, type Wish as Draw, type SecretId, type Show } from '../fun'
import type { visitorMemory } from '../visitorMemory'
import { PitStop } from './dispo/PitStop'
import { LightsOut } from './dispo/Stage'
import { StartGame } from '../StartGame'
import { useSideways } from '../useSideways'
import { Bricks } from './dispo/Bricks'
import { Mist } from './dispo/Mist'
import { Penalty } from './dispo/Penalty'
import { Wish } from './dispo/Wish'
import { Rain } from '../Rain'

/** Hauteur cachée par le clavier (iOS ne redimensionne pas la page) : la bulle se pose au-dessus */
const keyboard = () => { const v = window.visualViewport; return v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0 }

export function useDispoFun({ name, message, nick, date, start, end, away, memory, setMessage }: {
  name: string; message: string; nick: string; date?: string; start: string; end: string
  /** Jours depuis la dernière visite */
  away: number; memory: ReturnType<typeof visitorMemory>; setMessage: (f: (m: string) => string) => void
}) {
  const [rain, setRain] = useState<{ emoji: string; n: number }>()
  const [gp, setGp] = useState(false)
  const [mood, setMood] = useState<Mood>()
  const [mask, setMask] = useState<string>()
  const [drop, setDrop] = useState(0)
  const [asleep, setAsleep] = useState(false)
  const [toast, setToast] = useState<{ msg: string; sub?: string; up: number }>()
  const [found, setFound] = useState<ReadonlySet<SecretId>>(() => new Set(memory.secrets()))
  const [game, setGame] = useState(false)
  const [best, setBest] = useState(memory.bestReaction)
  const [quake, setQuake] = useState(false)
  const [dance, setDance] = useState(false)
  const [show, setShow] = useState<Show & { n: number; hidden: { top: number; up: number } }>()
  const [stamped, setStamped] = useState<ReadonlySet<string>>(new Set())
  const [scene, setScene] = useState<SceneId>()
  const [wish, setWish] = useState<{ draw: Draw; left: number; n: number }>()
  const [cheer, setCheer] = useState(0)
  const [review, setReview] = useState<{ id: string; done: boolean }>()
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set())
  const hush = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const curtain = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const busy = useRef({ key: '', n: 0 })
  const picks = useRef({ key: '', n: 0 })
  const played = useRef(false)
  const taps = useRef(0)
  const konami = useRef(0)
  const touch = useRef<{ x: number; y: number } | undefined>(undefined)
  const maskN = useRef(0)
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const faceY = useRef<number | undefined>(undefined)
  const firedWord = useRef<string | undefined>(undefined)
  const firedScene = useRef<SceneId | undefined>(undefined)
  const shots = useRef(false)
  const five = useRef(false)

  const party = (emoji: string) => { setRain({ emoji, n: Date.now() }); setTimeout(() => setRain(undefined), 3500) }
  /** Lumières éteintes, trois secondes (la durée est aussi dans `.lights-out`) */
  const play = (s: Show) => {
    setShow({ ...s, n: Date.now(), hidden: { top: window.visualViewport?.offsetTop ?? 0, up: keyboard() } })
    clearTimeout(curtain.current)
    curtain.current = setTimeout(() => setShow(undefined), 3400)
  }
  const flash = (m: Mood) => { setMood(m); setTimeout(() => setMood(undefined), 4000) }
  /** Bulle : un message, et/ou un secret découvert (compté une seule fois) */
  const say = (msg?: string, id?: SecretId) => {
    let sub: string | undefined
    if (id && memory.find(id)) {
      const all = memory.secrets(), n = secretCount(all), s = SECRETS[id]
      setFound(new Set(all))
      sub = s.rare ? `💎 Secret rare : ${s.name}` : `🔎 Secret ${n}/${SECRET_TOTAL} : ${s.name}`
      if (!s.rare && n === SECRET_TOTAL) { msg = `Tout est trouvé. Tu connais cette page mieux que ${nick} 🕵️`; party('🏆') }
    }
    if (!msg && !sub) return
    setToast({ msg: msg ?? sub!, sub: msg ? sub : undefined, up: keyboard() })
    clearTimeout(hush.current)
    hush.current = setTimeout(() => setToast(undefined), sub ? 5500 : 4000)
  }
  const find = (id: SecretId) => say(undefined, id)

  const cast = () => {
    const draw = makeWish(memory.wishes(), nick)
    memory.wished(draw.stars)
    if (draw.stars === 5) five.current = true
    setWish({ draw, left: PITY - memory.wishes(), n: Date.now() })
  }
  /** Fin d'une scène : le secret n'est annoncé que là, la bulle serait cachée derrière */
  const leave = (id: SceneId, msg?: string) => {
    setScene(undefined)
    if (id === 'penalty' && !shots.current) return
    say(msg, id)
    if (id === 'voeu' && five.current) { five.current = false; say(msg, 'cinq') }
  }

  // Mots magiques : effet une seule fois par mot
  const word = wordEgg(`${name} ${message}`, nick)
  const act = SCENES.find((id) => id === word?.id)
  useEffect(() => {
    if (!word || firedWord.current === word.msg) return
    firedWord.current = word.msg
    if (word.rain) party(word.rain)
    if (word.gp) setGp(true)
    if (word.show) play(word.show)
    if (word.dance) { setDance(true); setTimeout(() => setDance(false), 3400) }
    if (word.id === 'om') { setQuake(true); setTimeout(() => setQuake(false), 2400) }
    if (!act) find(word.id)
  }, [word?.msg]) // eslint-disable-line react-hooks/exhaustive-deps

  // Scène plein écran : elle attend une pause dans la frappe, et ne part pas quand le mot était déjà là
  // (nom retenu, « Modifier » une vieille demande). Effacer le mot et le retaper la relance.
  useEffect(() => {
    if (!act) { firedScene.current = undefined; return }
    if (firedScene.current === act) return
    if (!document.activeElement?.matches('input, textarea')) { firedScene.current = act; return }
    const t = setTimeout(() => {
      firedScene.current = act
      shots.current = false
      if (act === 'voeu') cast()
      setScene(act)
    }, 700)
    return () => clearTimeout(t)
  }, [act, name, message]) // eslint-disable-line react-hooks/exhaustive-deps

  // Téléphone couché : la page glisse du côté où il penche
  const lean = useSideways()
  useEffect(() => { if (lean !== undefined) say(lean ? 'Redresse-moi, tout part sur le côté.' : 'Merci. Un créneau a failli tomber.', lean ? 'penche' : undefined) }, [lean]) // eslint-disable-line react-hooks/exhaustive-deps

  // VIP : le prénom retenu suffit aux visites suivantes ; l'entrée en scène ne se joue que quand on vient de le taper
  const vip = vipName(name)
  const [known] = useState(!!vip)
  const lines = vip ? VIP_LINES : LINES
  useEffect(() => {
    if (!vip) return
    find('vip')
    if (!known) { memory.setName(name.trim()); play({ title: vip, sub: 'est sur la liste. Accès total.' }) }
    // Barre du navigateur : noire comme la salle
    const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')], before = bars.map((m) => m.content)
    bars.forEach((m) => { m.content = '#08080c' })
    return () => bars.forEach((m, i) => { m.content = before[i] })
  }, [vip]) // eslint-disable-line react-hooks/exhaustive-deps

  // Autres secrets qui dépendent de la saisie
  const long = date ? marathon(start, end) : null
  const room = date ? room140(start, end) : null
  const me = !!date && name.trim().toLowerCase() === nick.toLowerCase()
  const fan = !word && !!fanEgg(`${name} ${message}`)
  const birthday = !!dateEgg(date, '', nick)?.startsWith('🎂')
  useEffect(() => { if (long) find('marathon') }, [long]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (room) find('chambre') }, [room]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me) find('moi') }, [me]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fan) find('fan') }, [fan]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (birthday) find('anniv') }, [birthday]) // eslint-disable-line react-hooks/exhaustive-deps

  // À l'ouverture : moment spécial, retour après une longue absence
  const [hello] = useState(() => { const t = timeEgg(new Date()), c = comeback(away); return { msg: c ?? t?.msg, ids: [t?.id, c ? 'revenant' as const : undefined].filter((x) => !!x) } })
  useEffect(() => { hello.ids.forEach(find) }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
      if (window.scrollY <= 0 && a.y < 220 && p.clientY - a.y > 140) say('Tu cherches quoi là-haut ? 👀', 'haut')
      konami.current = konamiStep(konami.current, swipe(p.clientX - a.x, p.clientY - a.y))
      if (konami.current === KONAMI_LENGTH) { konami.current = 0; setGp((g) => !g); party('🏁'); find('konami') }
    },
  }

  /** 7 taps sur l'en-tête */
  const tapHero = () => { if (++taps.current % 7 === 0) { party(pick(['⭐', '🏎️', '🧱', '🌸', '💙'])); find('taps') } }

  /** Créneau occupé touché quand même */
  const insist = (key: string) => {
    const n = busy.current.key === key ? busy.current.n + 1 : 1
    busy.current = { key, n }
    say(lines.insist[Math.min(n, lines.insist.length) - 1], n >= 3 ? 'insiste' : undefined)
  }
  /** Créneau choisi ; au 6e changement d'avis… */
  const hesitate = (key: string) => {
    if (picks.current.key === key) return
    picks.current = { key, n: picks.current.n + 1 }
    if (picks.current.n % 6 === 0) say('Stratégie Ferrari en cours… On passe au plan F 🤌', 'indecis')
  }
  /** Billet validé : coup de tampon */
  const stamp = (id: string) => {
    if (stamped.has(id)) return say('Déjà composté. On n’est pas dans le RER.')
    setStamped(new Set([...stamped, id]))
    find('tampon')
  }

  /** Billet refusé : la VAR vérifie, et confirme */
  const appeal = (id: string) => {
    if (review) return
    if (reviewed.has(id)) return say('Décision définitive. L’arbitre est rentré chez lui.')
    setReview({ id, done: false })
    setTimeout(() => setReview({ id, done: true }), 2300)
    setTimeout(() => { setReview(undefined); setReviewed((s) => new Set([...s, id])); find('var') }, 5000)
  }
  /** VIP : le public du pass touché */
  const chant = () => { if (cheer) return; setCheer(Date.now()); setTimeout(() => { setCheer(0); find('foule') }, 3600) }

  /** Mascotte : appui long = masque (licorne rare), glisser vers le bas = chute, toucher = réveil */
  // Fonction de rendu (pas un composant) : l'élément n'est pas recréé à chaque rendu, l'appui long survit
  const mascot = (base: Mood) => {
    const now = mood ?? base
    const face = asleep ? '😴' : mask ?? (vip && now === 'idle' ? '😎' : MASCOT[now])
    return (
      <div key={drop} className={`dispo-face${drop ? ' drop' : ''}`}
        onPointerDown={(ev: PointerEvent<HTMLDivElement>) => {
          ev.stopPropagation()
          ev.currentTarget.setPointerCapture(ev.pointerId)
          faceY.current = ev.clientY
          if (asleep) find('sieste')
          press.current = setTimeout(() => {
            const m = rollMask(maskN.current++)
            setMask(m)
            if (m === UNICORN) { say('Tu as trouvé la licorne, fais une capture ! 🦄✨', 'licorne'); party('🦄') } else find('masque')
          }, 500)
        }}
        onPointerUp={(ev) => {
          clearTimeout(press.current)
          if (faceY.current !== undefined && ev.clientY - faceY.current > 60) { setDrop(Date.now()); say('Aïe 🤕', 'chute') }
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
    gp, party, flash, mascot, pageTouch, tapHero, insist, hesitate, stamp, stamped, found, dance, lines, appeal, review, reviewed, chant, cheer: !!cheer,
    /** Côté où la page a glissé (0 : redressée ; undefined : jamais penchée) */
    lean,
    /** Prénom VIP, tel qu'il est écrit : toute la page passe en salle de concert */
    vip,
    /** Remarque sur la durée choisie */
    long: long ?? room,
    complete: secretCount(found) === SECRET_TOTAL,
    /** Pendant le séisme : le bouton d'envoi fait semblant de refuser */
    quake, om: word?.id === 'om',
    /** Phrase d'accueil spéciale (retour, minuit pile…) */
    hello: hello.msg,
    pass: {
      onTap: tapHero,
      onGame: () => setGame(true),
      onPull: (broken: boolean) => say(broken ? 'Bravo, tu l’as cassé. On t’en réimprime un 🖨️' : undefined, 'cordon'),
      onScratch: () => find('gratter'),
    },
    /** Demande envoyée : on repart de zéro */
    sent: () => { picks.current = { key: '', n: 0 } },
    pit: word?.id === 'boxbox' && <PitStop face={MASCOT.busy} />,
    /** Message du mot magique tapé (à afficher sous le formulaire) */
    wordMsg: word?.id === 'boxbox' ? undefined : word?.msg,
    overlay: (
      <>
        {show && <LightsOut key={show.n} show={show} hidden={show.hidden} />}
        {rain && <Rain key={rain.n} emoji={rain.emoji} />}
        {toast && <div className="snack-zone egg" role="status" style={{ '--up': `${toast.up}px` } as React.CSSProperties}><p className="snack">{nb(toast.msg)}{toast.sub && <small>{toast.sub}</small>}</p></div>}
        {scene === 'lego' && <Bricks onClose={() => leave('lego')} />}
        {scene === 'brume' && <Mist onClose={() => leave('brume')} />}
        {scene === 'voeu' && wish && (
          <Wish key={wish.n} draw={wish.draw} left={wish.left} onAgain={cast} onClose={() => leave('voeu')}
            onAdd={() => { setMessage((m) => withWish(m, wish.draw)); leave('voeu', 'Lot ajouté à ton petit mot 🌠') }} />
        )}
        {scene === 'penalty' && (
          <Penalty onPlay={() => { shots.current = true }} onClose={() => leave('penalty')}
            onAdd={(n) => { setMessage((m) => withGoals(m, n)); leave('penalty', 'Score ajouté à ton petit mot 🥅') }} />
        )}
        {game && (
          <StartGame best={best}
            onResult={(ms) => { played.current = true; setBest(memory.reaction(ms)) }}
            onAdd={(ms) => { setMessage((m) => withReaction(m, ms)); setGame(false); say(date ? 'Record ajouté à ton petit mot 🚦' : 'Record noté 🚦 Choisis un créneau, il partira avec ta demande.', 'feux') }}
            onClose={() => { setGame(false); if (played.current) find('feux') }} />
        )}
      </>
    ),
  }
}
