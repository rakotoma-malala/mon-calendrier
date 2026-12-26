// Tous les easter eggs de la page partagée : gestes, minuteries, pluie, mode GP, mascotte.
// La page fournit ce qui est saisi et l'humeur de base ; elle reçoit des éléments prêts à afficher.
import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react'
import { ACTIVITIES, comeback, dateEgg, fanEgg, fanSmoke, KONAMI_LENGTH, konamiStep, lampTime, LINES, marathon, MASCOT, mirror, nb, politeEgg, rollMask, room140, SCENES, SECRET_TOTAL, secretCount, SECRETS, swipe, timeEggs, TRICKS, typed, UNICORN, VIP_LINES, vipName, withReaction, wordEgg, type Mood, type SceneId, type SecretId, type Show, type Trick } from '../fun'
import { GAMES } from '../games'
import { juggleLine, type Toss } from '../toys'
import type { visitorMemory } from '../visitorMemory'
import { Doodle } from './dispo/Doodle'
import { Fingertip, type Finger } from './dispo/Fingertip'
import { Hanging } from './dispo/Hanging'
import { Eyes, HideSeek } from './dispo/HideSeek'
import { Mirror } from './dispo/Mirror'
import { PitStop } from './dispo/PitStop'
import { Radio } from './dispo/Radio'
import { LightsOut } from './dispo/Stage'
import { StartGame } from '../StartGame'
import { useSideways } from '../useSideways'
import { Fireworks, Howl, Lamp } from './dispo/Nights'
import type { SceneProps } from './dispo/Scenes'
import { calm, hiddenNow, type Hidden } from './dispo/takeover'
import { Toys } from './dispo/Toys'
import { Chat, Dust, Sea } from './dispo/Tricks'
import { Wanted } from './dispo/Wanted'
import type { Plan } from './dispo/Wheel'
import { Rain } from '../Rain'

/** Les scènes arrivent à part, dès qu'un jour est choisi. Réseau perdu : la scène se referme, rien d'autre ne se passe */
const loadScenes = () => import('./dispo/Scenes')
const Scene = lazy(() => loadScenes().catch(() => ({ default: function Lost({ onClose }: SceneProps & { id: SceneId }) { useEffect(onClose, []); return null } }))) // eslint-disable-line react-hooks/exhaustive-deps

/** Ce qui se pose par-dessus la page, une chose à la fois : ampoule, araignée, cache-cache, étoiles de recherche, miroir, dessin */
type Prop = 'bulb' | 'spider' | 'seek' | 'ghost' | 'wanted' | 'mirror' | 'doodle'
const MAGIC: Finger = { kind: 'magic', colors: ['#ffe27a', '#fff', '#c9a6ff', '#8fe3ff'] }, GOLD: Finger = { kind: 'gold', colors: ['#ffd37a', '#fff3cf', '#ffb14a'] }, HAZE: Finger = { kind: 'smoke', colors: ['#b9e8a8', '#f2fff0', '#7fc98a'] }
/** Moments spéciaux à l'ouverture : ce que chacun pose sur la page */
const MOMENTS: Partial<Record<SecretId, Finger | Prop>> = { minuit: GOLD, quatre20: HAZE, vendredi13: 'spider', revenant: 'ghost' }

export function useDispoFun({ name, message, motif, when, nick, date, start, end, away, memory, setMessage }: {
  name: string; message: string; motif: string; /** Jour et heure choisis, en toutes lettres */ when?: string; nick: string; date?: string; start: string; end: string
  /** Jours depuis la dernière visite */
  away: number; memory: ReturnType<typeof visitorMemory>; setMessage: (f: (m: string) => string) => void
}) {
  const [rain, setRain] = useState<{ emoji: string; n: number }>()
  const [gp, setGp] = useState(false)
  const [mood, setMood] = useState<Mood>()
  const [mask, setMask] = useState<string>()
  const [asleep, setAsleep] = useState(false)
  const [toast, setToast] = useState<{ msg: string; sub?: string; up: number }>()
  const [found, setFound] = useState<ReadonlySet<SecretId>>(() => new Set(memory.secrets()))
  const [game, setGame] = useState(false)
  const [best, setBest] = useState(memory.bestReaction)
  const [trick, setTrick] = useState<{ id: Trick; n: number; hidden: Hidden; mid: number }>()
  const [toss, setToss] = useState<{ toss: Toss; onThud?: () => void; onEnd?: (n: number) => void }>()
  const [finger, setFinger] = useState<Finger>()
  const [prop, setProp] = useState<{ id: Prop; n: number; hidden: Hidden; /** Miroir cassé : la page se remet à l'endroit, les éclats tombent encore */ broken?: boolean }>()
  const [howl, setHowl] = useState<'on' | 'over'>()
  const [startled, setStartled] = useState(false)
  const [peering, setPeering] = useState(false)
  const [show, setShow] = useState<Show & { n: number; hidden: Hidden }>()
  const [stamped, setStamped] = useState<ReadonlySet<string>>(new Set())
  const [scene, setScene] = useState<SceneId>()
  const [cheer, setCheer] = useState(0)
  const [encore, setEncore] = useState(false)
  const [giggle, setGiggle] = useState(false)
  const [review, setReview] = useState<{ id: string; done: boolean }>()
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set())
  const hush = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const trickEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const busy = useRef({ key: '', n: 0 })
  const picks = useRef<{ key: string; n: number; plans: Plan[] }>({ key: '', n: 0, plans: [] })
  const played = useRef(false)
  const taps = useRef(0)
  const konami = useRef(0)
  const touch = useRef<{ x: number; y: number; bottom: boolean } | undefined>(undefined)
  const digs = useRef(0)
  const tried = useRef(new Set<string>()).current
  const maskN = useRef(0)
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  /** Doigt sur la mascotte : départ, dernier virage, et nombre de va-et-vient */
  const rub = useRef<{ x0: number; y: number; x: number; dir: number; turns: number } | undefined>(undefined)
  const face = useRef<HTMLDivElement>(null), eyes = useRef<HTMLDivElement>(null)
  const howled = useRef(false)
  const firedWord = useRef<string | undefined>(undefined)
  const firedScene = useRef<SceneId | undefined>(undefined)
  /** La scène ouverte : a-t-on joué, et gagné un secret en plus ? */
  const run = useRef<{ played: boolean; extra?: SecretId }>({ played: false })

  const party = (emoji: string) => { setRain({ emoji, n: Date.now() }); setTimeout(() => setRain(undefined), 3500) }
  /** Des objets à attraper ; un nouveau lâcher remplace le précédent */
  const scatter = (t: Toss, more?: { onThud?: () => void; onEnd?: (n: number) => void }) => setToss({ toss: t, ...more })
  const put = (id: Prop) => setProp({ id, n: Date.now(), hidden: hiddenNow() })
  /** Lumières éteintes : quelques secondes, plus si on allume les téléphones de la salle */
  const play = (s: Show) => setShow({ ...s, n: Date.now(), hidden: hiddenNow() })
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
    setToast({ msg: msg ?? sub!, sub: msg ? sub : undefined, up: hiddenNow().up })
    clearTimeout(hush.current)
    hush.current = setTimeout(() => setToast(undefined), sub ? 5500 : 4000)
  }
  const find = (id: SecretId) => say(undefined, id)
  const clear = () => setProp(undefined)

  /** Fin d'une scène : le secret n'est annoncé que là, la bulle serait cachée derrière */
  const leave = (id: SceneId, msg?: string) => {
    setScene(undefined)
    if (GAMES.has(id) && !run.current.played) return
    if (word?.id === id && word.gp) setGp(true)
    say(msg, id)
    if (run.current.extra) say(msg, run.current.extra)
  }

  const open = (id: SceneId) => { run.current = { played: false }; setScene(id) }
  // Un jour est choisi, le formulaire va s'ouvrir : c'est le moment de charger les scènes
  useEffect(() => { if (date) loadScenes().catch(() => {}) }, [date])

  // Mots magiques : effet une seule fois par mot
  const text = `${name} ${typed(message)}`
  const word = wordEgg(text, nick)
  const act = SCENES.find((id) => id === word?.id)
  useEffect(() => {
    if (!word || firedWord.current === word.msg) return
    firedWord.current = word.msg
    if (word.toss) { const t = word.toss, onEnd = t.kind === 'juggle' ? (n: number) => { if (n) say(juggleLine(n)) } : undefined; setTimeout(() => scatter(t, { onEnd }), word.after ?? 0) }
    if (word.gp && !act) setGp(true)
    if (word.id === 'gta') put('wanted')
    if (word.show) play(word.show)
    if (word.trick) perform(word.trick)
    if (!act) find(word.id)
  }, [word?.msg]) // eslint-disable-line react-hooks/exhaustive-deps

  // Scène plein écran : elle attend une pause dans la frappe, et ne part pas quand le mot était déjà là
  // (nom retenu, « Modifier » une vieille demande). Effacer le mot et le retaper la relance.
  useEffect(() => {
    if (!act) { firedScene.current = undefined; return }
    if (firedScene.current === act) return
    if (!document.activeElement?.matches('input, textarea')) { firedScene.current = act; if (word?.gp) setGp(true); return }
    const t = setTimeout(() => {
      firedScene.current = act
      open(act)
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
  useEffect(() => { if (me) { find('moi'); put('mirror') } }, [me]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fan) { find('fan'); setFinger({ kind: 'smoke', colors: fanSmoke(text) }) } }, [fan]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (polite) { say(polite, 'poli'); setFinger(MAGIC) } }, [polite]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (twin) find('miroir') }, [twin]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (birthday) find('anniv') }, [birthday]) // eslint-disable-line react-hooks/exhaustive-deps

  // À l'ouverture : moment spécial, retour après une longue absence
  const [hello] = useState(() => { const t = timeEggs(new Date()), c = comeback(away); return { msg: c ?? t[0]?.msg, ids: [...t.map((x) => x.id), ...(c ? ['revenant' as const] : [])] } })
  // Plusieurs à la fois (minuit un 1er janvier) : une annonce après l'autre
  useEffect(() => { const all = hello.ids.map((id, i) => setTimeout(() => { find(id); const m = MOMENTS[id]; if (typeof m === 'string') put(m); else if (m) setFinger(m) }, i * 5600)); return () => all.forEach(clearTimeout) }, []) // eslint-disable-line react-hooks/exhaustive-deps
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
      put('seek')
    }
    const theme = matchMedia('(prefers-color-scheme: dark)')
    const flip = () => { say(theme.matches ? 'Qui a éteint ? J’étais en train de lire.' : 'Aïe, mes yeux. Préviens, la prochaine fois.', 'sombre'); put('bulb') }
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

  /** Gestes sur toute la page : code tactile, tirer en haut, creuser en bas */
  const pageTouch = {
    onTouchStart: (ev: TouchEvent) => { const p = ev.touches[0]; touch.current = (ev.target as Element).closest('.dispo-face') ? undefined : { x: p.clientX, y: p.clientY, bottom: scrollY + innerHeight >= document.documentElement.scrollHeight - 4 } },
    onTouchMove: (ev: TouchEvent) => {
      const a = touch.current, p = ev.touches[0]
      if (!a || scrollY > 0 || a.y >= 220) return
      if (!peering && Math.abs(p.clientX - a.x) > Math.max(20, p.clientY - a.y)) { touch.current = { ...a, y: 220 }; return } // de côté : on gratte le pass, on ne tire pas
      if (p.clientY - a.y < 24) return
      // Quelque chose descend avec la page, et regarde le doigt
      if (!peering) setPeering(true)
      eyes.current?.style.setProperty('--pull', `${Math.min(150, (p.clientY - a.y) * 0.62).toFixed(0)}px`)
      eyes.current?.style.setProperty('--look', ((p.clientX / innerWidth) * 2 - 1).toFixed(2))
    },
    onTouchEnd: (ev: TouchEvent) => {
      const a = touch.current, p = ev.changedTouches[0]
      if (peering) { eyes.current?.style.setProperty('--pull', '0px'); setTimeout(() => setPeering(false), 420) }
      if (!a) return
      if (window.scrollY <= 0 && a.y < 220 && p.clientY - a.y > 140) say('Tu cherches quoi là-haut ? 👀', 'haut')
      // Déjà tout en bas, et on tire encore : la terre vole ; à la troisième fois, on trouve quelque chose
      if (a.bottom && a.y - p.clientY > 110 && Math.abs(p.clientX - a.x) < 90) {
        const bone = ++digs.current >= 3, at = [{ x: Math.max(40, Math.min(innerWidth - 40, p.clientX)), y: innerHeight - 30 }]
        say(['Il n’y a plus rien en dessous.', 'Vraiment rien. Range cette pelle.', 'Bon, un os 🦴 Il est à toi, personne ne le réclame.'][Math.min(digs.current, 3) - 1], bone ? 'fond' : undefined)
        scatter(bone ? { kind: 'bone', faces: ['🦴'], size: 30, at } : { kind: 'pile', faces: ['🟤'], n: 9 * digs.current, size: 8, at, stay: 700, loose: true })
      }
      konami.current = konamiStep(konami.current, swipe(p.clientX - a.x, p.clientY - a.y))
      if (konami.current === KONAMI_LENGTH) { konami.current = 0; setGp((g) => !g); say('+30 vies. Fais-en bon usage.', 'konami'); scatter({ kind: 'pile', faces: Object.values(MASCOT), n: 30, size: 17 }) }
    },
  }

  /** L'en-tête encaisse de plus en plus fort ; au septième coup, il s'ouvre comme une piñata */
  const tapHero = (x: number, y: number) => {
    const n = ++taps.current % 7
    if (n) return n
    scatter({ kind: 'pile', faces: ['⭐', '🏎️', '🧱', '🌸', '💙'], n: 14, size: 19, at: [{ x, y }] }); find('taps')
    return 9
  }

  /** Créneau occupé touché quand même : il secoue la tête, de plus en plus fort */
  const insist = (key: string, el?: Element) => {
    const n = busy.current.key === key ? busy.current.n + 1 : 1, far = Math.min(3 + n * 3, 16), msg = lines.insist[Math.min(n, lines.insist.length) - 1]
    busy.current = { key, n }
    if (!calm()) el?.animate([0, -1, 1, -1, 1, -0.5, 0].map((k) => ({ transform: `translateX(${k * far}px) rotate(${k * Math.min(n, 5) * 0.5}deg)` })), { duration: 260 + n * 40, easing: 'ease-in-out' })
    if (msg.includes('le dessin')) put('doodle')
    say(msg, n >= 3 ? 'insiste' : undefined)
  }
  /** Créneau choisi ; au 6e changement d'avis, la roue décide entre ceux qu'on a essayés */
  const hesitate = (key: string, label: string, take: () => void) => {
    const p = picks.current
    if (p.key === key) return
    picks.current = { key, n: p.n + 1, plans: [...p.plans.filter((x) => x.key !== key), { key, label, take: () => { picks.current.key = key; take() } }].slice(-6) }
    if (picks.current.n % 6 === 0) setTimeout(() => open('indecis'), 420)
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
  /** Une activité essayée ; toutes, sans rien choisir ? Elles sautent de leurs boutons */
  const tryOut = (label: string) => {
    tried.add(label)
    if (tried.size < ACTIVITIES.length) return
    tried.clear(); say('Tout, donc. Prévois un bon mois.', 'tout')
    const at = [...document.querySelectorAll('.acts .act span')].slice(0, ACTIVITIES.length).map((el) => { const r = el.getBoundingClientRect(); return { x: Math.max(24, Math.min(innerWidth - 24, r.left + r.width / 2)), y: r.top + r.height / 2 } })
    scatter({ kind: 'pile', faces: ACTIVITIES.map((a) => a.emoji), size: 21, at })
  }
  /** Le bandeau des jours, poussé jusqu'au bout : la boule de cristal arrive à l'écran, sa scène aussi */
  const strip = (ev: { currentTarget: HTMLElement }) => { const el = ev.currentTarget; if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 90) loadScenes().catch(() => {}) }

  /** La mascotte n'est plus à sa place : dans une main, en l'air, ou cachée au bord de l'écran */
  const out = toss?.toss.kind === 'home' || toss?.toss.kind === 'rainbow' || prop?.id === 'seek'
  /** Mascotte : appui long = le masque se décolle (licorne rare, un soir de pleine lune elle hurle), tirée vers le bas = elle se détache, frotter = chatouilles, toucher = réveil */
  // Fonction de rendu (pas un composant) : l'élément n'est pas recréé à chaque rendu, l'appui long survit
  const mascot = (base: Mood) => {
    const now = mood ?? base
    const calmFace = now === 'idle' || now === 'free'
    const look = startled ? '🙀' : giggle ? '😂' : asleep ? '😴' : trick?.id === 'blush' ? '😳' : howl ? '🐺' : mask ?? (wolf && calmFace ? '🐺' : vip && now === 'idle' ? '😎' : MASCOT[now])
    const nudge = (x = 0, y = 0) => { const s = face.current?.style; if (s) { s.transition = x || y ? 'none' : ''; s.translate = x || y ? `${x}px ${y}px` : '' } }
    const letGo = () => { clearTimeout(press.current); rub.current = undefined; nudge(); if (howl === 'on') { setHowl('over'); setTimeout(() => setHowl(undefined), 900) } }
    return (
      <div ref={face} className={`dispo-face${wolf ? ' moon' : ''}${giggle ? ' giggle' : ''}${startled ? ' startled' : ''}${howl === 'on' ? ' howling' : ''}${out ? ' gone' : ''}`}
        onPointerDown={(ev: PointerEvent<HTMLDivElement>) => {
          ev.stopPropagation()
          if (out) return
          ev.currentTarget.setPointerCapture(ev.pointerId)
          const at = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }
          rub.current = { x0: at.x, y: at.y, x: at.x, dir: 0, turns: 0 }
          if (asleep) { find('sieste'); setStartled(true); setTimeout(() => setStartled(false), 900) }
          press.current = setTimeout(() => {
            if (wolf && !howled.current) { howled.current = true; setHowl('on'); return }
            // L'ancien visage reste au bout du doigt : on peut le jeter
            const m = rollMask(maskN.current++)
            rub.current = undefined; nudge()
            if (m === UNICORN) { say('Tu as trouvé la licorne, fais une capture ! 🦄✨', 'licorne'); scatter({ kind: 'rainbow', faces: [UNICORN], size: 34, hold: at }, { onEnd: () => setMask(UNICORN) }); return }
            setMask(m); scatter({ kind: 'pile', faces: [look], n: 1, size: 27, hold: at }); find('masque')
          }, 500)
        }}
        onPointerMove={(ev) => {
          const r = rub.current, dx = ev.clientX - (r?.x ?? 0)
          if (!r || howl === 'on') return
          const down = ev.clientY - r.y
          if (down > 14) clearTimeout(press.current) // elle vient avec le doigt : ce n'est plus un appui long
          nudge(Math.max(-16, Math.min(16, (ev.clientX - r.x0) * 0.4)), Math.max(-6, Math.min(26, down * 0.42))) // elle suit le doigt, retenue par sa place
          if (down > 60) {
            clearTimeout(press.current); rub.current = undefined; nudge()
            return scatter({ kind: 'home', faces: [look], size: 28, hurt: '🤕', hold: { x: ev.clientX, y: ev.clientY, id: ev.pointerId } }, { onThud: () => say('Aïe 🤕', 'chute') })
          }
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
        onPointerUp={letGo} onPointerCancel={letGo}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { e.stopPropagation(); setAsleep(false) }}>
        {!out && look}{asleep && !out && <small className="zzz">💤</small>}
        {howl && <Howl on={howl === 'on'} />}
      </div>
    )
  }

  return {
    gp, party, flash, mascot, pageTouch, tapHero, insist, hesitate, stamp, stamped, found, lines, appeal, review, reviewed, chant, tryOut, strip,
    /** Ce que le public du pass VIP scande, et s'il attend qu'on le fasse taire */
    crowd: { chant: encore ? 'Une autre' : cheer && vip ? vip : undefined, loop: encore },
    /** Tour que la page joue en ce moment : une classe sur la page */
    trick: trick?.id, mid: trick?.mid,
    /** De l'autre côté du miroir : la page est à l'envers tant qu'il n'est pas cassé */
    mirrored: prop?.id === 'mirror' && !prop.broken,
    /** Côté où la page a glissé (0 : redressée ; undefined : jamais penchée) */
    lean,
    /** Prénom VIP, tel qu'il est écrit : toute la page passe en salle de concert */
    vip,
    /** Remarque sur la durée choisie */
    long: long ?? twin ?? room,
    /** Scène proposée par le choix qu'on vient de faire : un bouton à côté de la remarque, jamais une surprise en pleine saisie */
    offer: birthday ? 'anniv' as const : word ? undefined : long ? 'marathon' as const : twin ? 'miroir' as const : room ? 'chambre' as const : undefined,
    open,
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
    sent: () => { picks.current = { key: '', n: 0, plans: [] }; if (vip) { setEncore(true); say('Une autre ! Une autre ! Le public s’est levé, tout en haut.') } },
    pit: word?.id === 'boxbox' ? <PitStop face={MASCOT.busy} /> : word?.id === 'pilote' && <Radio intro={word.msg} nick={nick} face={MASCOT.busy} />,
    /** Message du mot magique tapé (à afficher sous le formulaire) */
    wordMsg: word?.id === 'boxbox' || word?.id === 'pilote' ? undefined : word?.msg,
    overlay: (
      <>
        {show && <LightsOut key={show.n} show={show} hidden={show.hidden} onEnd={() => setShow(undefined)} />}
        {finger && <Fingertip finger={finger} onEnd={() => setFinger(undefined)} />}
        {toss && <Toys toss={toss.toss} home={() => face.current?.getBoundingClientRect()} onThud={toss.onThud} onEnd={(n) => { setToss((t) => (t === toss ? undefined : t)); toss.onEnd?.(n) }} />}
        {peering && <Eyes ref={eyes} />}
        {(prop?.id === 'bulb' || prop?.id === 'spider') && <Hanging key={prop.n} what={prop.id} onEnd={clear} />}
        {prop?.id === 'seek' && <HideSeek key={prop.n} face="🫣" laugh="😆" onEnd={clear} />}
        {prop?.id === 'ghost' && <HideSeek key={prop.n} face="👻" laugh="😱" onEnd={clear} />}
        {prop?.id === 'wanted' && <Wanted key={prop.n} hidden={prop.hidden} onEnd={clear} />}
        {prop?.id === 'mirror' && <Mirror key={prop.n} hidden={prop.hidden} onBreak={() => setProp({ ...prop, broken: true })} onEnd={clear} />}
        {prop?.id === 'doodle' && <Doodle key={prop.n} onEnd={clear} />}
        {rain && <Rain key={rain.n} emoji={rain.emoji} />}
        {toast && <div className="snack-zone egg" role="status" style={{ '--up': `${toast.up}px` } as React.CSSProperties}><p className="snack">{nb(toast.msg)}{toast.sub && <small>{toast.sub}</small>}</p></div>}
        {trick?.id === 'sink' && <Sea key={trick.n} hidden={trick.hidden} />}
        {trick?.id === 'chat' && <Chat key={trick.n} nick={nick} name={name} hidden={trick.hidden} />}
        {trick?.id === 'dust' && <Dust key={trick.n} />}
        {lamp && <Lamp onOff={lightUp} />}
        {sky && <Fireworks year={sky} onEnd={() => setSky(undefined)} />}
        {scene && (
          <Suspense fallback={null}><Scene id={scene} nick={nick} name={name} motif={motif} when={when} start={start} end={end} text={text} plans={picks.current.plans} memory={memory}
            onClose={() => leave(scene, scene === 'bout' ? 'Fin du calendrier. Après, même moi je ne sais pas.' : scene === 'indecis' ? 'Stratégie Ferrari en cours… On passe au plan F 🤌' : undefined)}
            onPlay={(extra) => { run.current = { played: true, extra: extra ?? run.current.extra } }}
            onNote={(write, done) => { setMessage(write); leave(scene, done) }} /></Suspense>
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
