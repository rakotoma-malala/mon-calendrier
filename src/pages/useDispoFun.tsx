// Tous les easter eggs de la page partagée : gestes, minuteries, pluie, mode GP, mascotte.
// La page fournit ce qui est saisi et l'humeur de base ; elle reçoit des éléments prêts à afficher.
import { useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react'
import { ACTIVITIES, comeback, dateEgg, fanEgg, KONAMI_LENGTH, konamiStep, lampTime, LINES, marathon, MASCOT, mirror, nb, pick, politeEgg, rollMask, room140, SCENES, SECRET_TOTAL, secretCount, SECRETS, swipe, timeEggs, TRICKS, typed, UNICORN, VIP_LINES, vipName, withReaction, wordEgg, type Mood, type SceneId, type SecretId, type Show, type Trick } from '../fun'
import type { visitorMemory } from '../visitorMemory'
import { PitStop } from './dispo/PitStop'
import { LightsOut } from './dispo/Stage'
import { StartGame } from '../StartGame'
import { useSideways } from '../useSideways'
import { Fireworks, Lamp } from './dispo/Nights'
import { GAMES, Scene } from './dispo/Scenes'
import { Chat, Dust, Sea, type Hidden } from './dispo/Tricks'
import { Rain } from '../Rain'

/** Hauteur cachée par le clavier (iOS ne redimensionne pas la page) : la bulle se pose au-dessus */
const keyboard = () => { const v = window.visualViewport; return v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0 }
const hiddenNow = (): Hidden => ({ top: window.visualViewport?.offsetTop ?? 0, up: keyboard() })

export function useDispoFun({ name, message, motif, when, nick, date, start, end, away, memory, setMessage }: {
  name: string; message: string; motif: string; /** Jour et heure choisis, en toutes lettres */ when?: string; nick: string; date?: string; start: string; end: string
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
  const [trick, setTrick] = useState<{ id: Trick; n: number; hidden: Hidden; mid: number }>()
  const [show, setShow] = useState<Show & { n: number; hidden: Hidden }>()
  const [stamped, setStamped] = useState<ReadonlySet<string>>(new Set())
  const [scene, setScene] = useState<SceneId>()
  const [cheer, setCheer] = useState(0)
  const [encore, setEncore] = useState(false)
  const [giggle, setGiggle] = useState(false)
  const [review, setReview] = useState<{ id: string; done: boolean }>()
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set())
  const hush = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const curtain = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const trickEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const busy = useRef({ key: '', n: 0 })
  const picks = useRef({ key: '', n: 0 })
  const played = useRef(false)
  const taps = useRef(0)
  const konami = useRef(0)
  const touch = useRef<{ x: number; y: number; bottom: boolean } | undefined>(undefined)
  const digs = useRef(0)
  const tried = useRef(new Set<string>()).current
  const maskN = useRef(0)
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  /** Doigt sur la mascotte : départ, dernier virage, et nombre de va-et-vient */
  const rub = useRef<{ y: number; x: number; dir: number; turns: number } | undefined>(undefined)
  const firedWord = useRef<string | undefined>(undefined)
  const firedScene = useRef<SceneId | undefined>(undefined)
  /** La scène ouverte : a-t-on joué, et gagné un secret en plus ? */
  const run = useRef<{ played: boolean; extra?: SecretId }>({ played: false })

  const party = (emoji: string) => { setRain({ emoji, n: Date.now() }); setTimeout(() => setRain(undefined), 3500) }
  /** Lumières éteintes, trois secondes (la durée est aussi dans `.lights-out`) */
  const play = (s: Show) => {
    setShow({ ...s, n: Date.now(), hidden: hiddenNow() })
    clearTimeout(curtain.current)
    curtain.current = setTimeout(() => setShow(undefined), 3400)
  }
  /** Un tour joué par la page elle-même ; un nouveau mot remplace celui en cours */
  const perform = (id: Trick) => {
    const hidden = hiddenNow()
    // La page tourne ou coule autour de ce qu'on en voit, pas de son vrai milieu, bien plus bas
    setTrick({ id, n: Date.now(), hidden, mid: Math.round(scrollY + hidden.top + (innerHeight - hidden.top - hidden.up) / 2) })
    clearTimeout(trickEnd.current)
    trickEnd.current = setTimeout(() => setTrick(undefined), TRICKS[id])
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

  /** Fin d'une scène : le secret n'est annoncé que là, la bulle serait cachée derrière */
  const leave = (id: SceneId, msg?: string) => {
    setScene(undefined)
    if (GAMES.has(id) && !run.current.played) return
    say(msg, id)
    if (run.current.extra) say(msg, run.current.extra)
  }

  // Mots magiques : effet une seule fois par mot
  const text = `${name} ${typed(message)}`
  const word = wordEgg(text, nick)
  const act = SCENES.find((id) => id === word?.id)
  useEffect(() => {
    if (!word || firedWord.current === word.msg) return
    firedWord.current = word.msg
    if (word.rain) party(word.rain)
    if (word.gp) setGp(true)
    if (word.show) play(word.show)
    if (word.trick) perform(word.trick)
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
      run.current = { played: false }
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
  const fan = !word && !!fanEgg(text)
  const polite = politeEgg(text)
  const twin = date ? mirror(start, end) : null
  const birthday = !!dateEgg(date, '', nick)?.startsWith('🎂')
  useEffect(() => { if (long) find('marathon') }, [long]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (room) find('chambre') }, [room]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me) find('moi') }, [me]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fan) find('fan') }, [fan]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (polite) say(polite, 'poli') }, [polite]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (twin) find('miroir') }, [twin]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (birthday) find('anniv') }, [birthday]) // eslint-disable-line react-hooks/exhaustive-deps

  // À l'ouverture : moment spécial, retour après une longue absence
  const [hello] = useState(() => { const t = timeEggs(new Date()), c = comeback(away); return { msg: c ?? t[0]?.msg, ids: [...t.map((x) => x.id), ...(c ? ['revenant' as const] : [])] } })
  // Plusieurs à la fois (minuit un 1er janvier) : une annonce après l'autre
  useEffect(() => { const all = hello.ids.map((id, i) => setTimeout(() => find(id), i * 5600)); return () => all.forEach(clearTimeout) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const wolf = hello.ids.includes('lune')
  const [sky, setSky] = useState(() => (hello.ids.includes('annee') ? new Date().getFullYear() : undefined))

  // Au cœur de la nuit, une seule fois : page éteinte, jusqu'à ce qu'on la rallume ou qu'on choisisse un créneau
  const [lamp, setLamp] = useState(() => lampTime(new Date()) && !found.has('lampe'))
  const lightUp = () => { setLamp(false); find('lampe') }
  useEffect(() => { if (lamp && date) lightUp() }, [date]) // eslint-disable-line react-hooks/exhaustive-deps

  // Partir puis revenir (une fois par ouverture), et changer de thème : la page s'en rend compte
  useEffect(() => {
    const AWAY = 'Reviens 🥺'
    let left = 0, before = '', told = false
    const go = () => {
      if (document.hidden) { left = Date.now(); if (document.title !== AWAY) before = document.title; document.title = AWAY; return }
      if (before) document.title = before
      if (told || Date.now() - left < 2000 || document.querySelector('dialog[open]')) return
      told = true
      say('Ah, te revoilà. Je n’ai pas du tout attendu.', 'absent')
    }
    const theme = matchMedia('(prefers-color-scheme: dark)')
    const flip = () => say(theme.matches ? 'Qui a éteint ? J’étais en train de lire.' : 'Aïe, mes yeux. Préviens, la prochaine fois.', 'sombre')
    document.addEventListener('visibilitychange', go); theme.addEventListener('change', flip)
    return () => { document.removeEventListener('visibilitychange', go); theme.removeEventListener('change', flip) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // VIP, demande envoyée : le public réclame, une minute et demie au plus
  useEffect(() => { if (encore) { const t = setTimeout(() => setEncore(false), 90000); return () => clearTimeout(t) } }, [encore])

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
    onTouchStart: (ev: TouchEvent) => { const p = ev.touches[0]; touch.current = { x: p.clientX, y: p.clientY, bottom: scrollY + innerHeight >= document.documentElement.scrollHeight - 4 } },
    onTouchEnd: (ev: TouchEvent) => {
      const a = touch.current, p = ev.changedTouches[0]
      if (!a) return
      if (window.scrollY <= 0 && a.y < 220 && p.clientY - a.y > 140) say('Tu cherches quoi là-haut ? 👀', 'haut')
      // Déjà tout en bas, et on tire encore : à la troisième fois, on trouve quelque chose
      if (a.bottom && a.y - p.clientY > 110 && Math.abs(p.clientX - a.x) < 90) {
        digs.current++
        say(['Il n’y a plus rien en dessous.', 'Vraiment rien. Range cette pelle.', 'Bon, un os 🦴 Il est à toi, personne ne le réclame.'][Math.min(digs.current, 3) - 1], digs.current >= 3 ? 'fond' : undefined)
      }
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
  /** VIP : le public du pass touché. S'il réclamait un rappel, il l'a eu */
  const chant = () => {
    if (cheer) return
    const again = encore
    setEncore(false); setCheer(Date.now())
    setTimeout(() => { setCheer(0); if (again) say('Rappel accordé. Le public repart sans voix.', 'rappel'); else find('foule') }, 3600)
  }
  /** Une activité essayée ; toutes, sans rien choisir ? */
  const tryOut = (label: string) => { tried.add(label); if (tried.size === ACTIVITIES.length) { tried.clear(); say('Tout, donc. Prévois un bon mois.', 'tout') } }
  /** Le bandeau des jours, poussé jusqu'au bout */
  const strip = (ev: { currentTarget: HTMLElement }) => { const el = ev.currentTarget; if (!found.has('bout') && el.scrollLeft + el.clientWidth >= el.scrollWidth - 6) say('Fin du calendrier. Après, même moi je ne sais pas.', 'bout') }

  /** Mascotte : appui long = masque (licorne rare), glisser vers le bas = chute, frotter = chatouilles, toucher = réveil */
  // Fonction de rendu (pas un composant) : l'élément n'est pas recréé à chaque rendu, l'appui long survit
  const mascot = (base: Mood) => {
    const now = mood ?? base
    const calmFace = now === 'idle' || now === 'free'
    const face = giggle ? '😂' : asleep ? '😴' : mask ?? (wolf && calmFace ? '🐺' : vip && now === 'idle' ? '😎' : MASCOT[now])
    return (
      <div key={drop} className={`dispo-face${drop ? ' drop' : ''}${wolf ? ' moon' : ''}${giggle ? ' giggle' : ''}`}
        onPointerDown={(ev: PointerEvent<HTMLDivElement>) => {
          ev.stopPropagation()
          ev.currentTarget.setPointerCapture(ev.pointerId)
          rub.current = { y: ev.clientY, x: ev.clientX, dir: 0, turns: 0 }
          if (asleep) find('sieste')
          press.current = setTimeout(() => {
            const m = rollMask(maskN.current++)
            setMask(m)
            if (m === UNICORN) { say('Tu as trouvé la licorne, fais une capture ! 🦄✨', 'licorne'); party('🦄') } else find('masque')
          }, 500)
        }}
        onPointerMove={(ev) => {
          const r = rub.current, dx = ev.clientX - (r?.x ?? 0)
          if (!r) return
          if (r.dir && Math.sign(dx) === r.dir) { r.x = ev.clientX; return } // toujours du même côté : on suit le doigt
          if (Math.abs(dx) < 12) return
          clearTimeout(press.current) // il bouge : ce n'est plus un appui long
          if (r.dir) r.turns++
          r.dir = Math.sign(dx); r.x = ev.clientX
          if (r.turns < 5) return
          r.turns = 0
          if (giggle) return
          setGiggle(true); setTimeout(() => setGiggle(false), 2200)
          say('Arrête, arrête, pas là ! 🤣', 'chatouille')
        }}
        onPointerUp={(ev) => {
          clearTimeout(press.current)
          if (rub.current && ev.clientY - rub.current.y > 60) { setDrop(Date.now()); say('Aïe 🤕', 'chute') }
          rub.current = undefined
        }}
        onPointerCancel={() => { clearTimeout(press.current); rub.current = undefined }}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { e.stopPropagation(); setAsleep(false) }}>
        {face}{asleep && <small className="zzz">💤</small>}
      </div>
    )
  }

  return {
    gp, party, flash, mascot, pageTouch, tapHero, insist, hesitate, stamp, stamped, found, lines, appeal, review, reviewed, chant, tryOut, strip,
    /** Ce que le public du pass VIP scande, et s'il attend qu'on le fasse taire */
    crowd: { chant: encore ? 'Une autre' : cheer && vip ? vip : undefined, loop: encore },
    /** Tour que la page joue en ce moment : une classe sur la page */
    trick: trick?.id, mid: trick?.mid,
    /** Côté où la page a glissé (0 : redressée ; undefined : jamais penchée) */
    lean,
    /** Prénom VIP, tel qu'il est écrit : toute la page passe en salle de concert */
    vip,
    /** Remarque sur la durée choisie */
    long: long ?? twin ?? room,
    complete: secretCount(found) === SECRET_TOTAL,
    om: word?.id === 'om',
    /** Phrase d'accueil spéciale (retour, minuit pile…) */
    hello: hello.msg,
    pass: {
      onTap: tapHero,
      onGame: () => setGame(true),
      onPull: (broken: boolean) => say(broken ? 'Bravo, tu l’as cassé. On t’en réimprime un 🖨️' : undefined, 'cordon'),
      onScratch: () => find('gratter'),
    },
    /** Demande envoyée : on repart de zéro */
    sent: () => { picks.current = { key: '', n: 0 }; if (vip) { setEncore(true); say('Une autre ! Une autre ! Le public s’est levé, tout en haut.') } },
    pit: word?.id === 'boxbox' && <PitStop face={MASCOT.busy} />,
    /** Message du mot magique tapé (à afficher sous le formulaire) */
    wordMsg: word?.id === 'boxbox' ? undefined : word?.msg,
    overlay: (
      <>
        {show && <LightsOut key={show.n} show={show} hidden={show.hidden} />}
        {rain && <Rain key={rain.n} emoji={rain.emoji} />}
        {toast && <div className="snack-zone egg" role="status" style={{ '--up': `${toast.up}px` } as React.CSSProperties}><p className="snack">{nb(toast.msg)}{toast.sub && <small>{toast.sub}</small>}</p></div>}
        {trick?.id === 'sink' && <Sea key={trick.n} hidden={trick.hidden} />}
        {trick?.id === 'chat' && <Chat key={trick.n} nick={nick} name={name} hidden={trick.hidden} />}
        {trick?.id === 'dust' && <Dust key={trick.n} />}
        {lamp && <Lamp onOff={lightUp} />}
        {sky && <Fireworks year={sky} onEnd={() => setSky(undefined)} />}
        {scene && (
          <Scene id={scene} nick={nick} name={name} motif={motif} when={when} memory={memory} onClose={() => leave(scene)}
            onPlay={(extra) => { run.current = { played: true, extra: extra ?? run.current.extra } }}
            onNote={(write, done) => { setMessage(write); leave(scene, done) }} />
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
