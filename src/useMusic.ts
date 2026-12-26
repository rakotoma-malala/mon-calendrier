// Écoutes à l'écran : relues au plus toutes les 30 min, seulement quand un écran qui les montre est ouvert.
// Les totaux déjà lus restent sur le téléphone, donc s'affichent tout de suite et sans réseau.
import { useEffect, useSyncExternalStore } from 'react'
import { useReturn, useToday } from './clock'
import { dayKey } from './dates'
import { storage, useStore } from './store'
import { isDue, mergeTops, musicError, MusicError, readTops, usefulPeriods, type Tops } from './music'
import type { MusicAccount } from './types'

/** `since` : jour de la première écoute du compte (vide = aucune), appris à chaque lecture */
interface Book { user: string; since?: string; tops: Record<string, Tops> }
const RETRY = 2 * 60e3
const nameOf = (a: MusicAccount) => a.user.toLowerCase()

let book: Book | undefined = (() => { const x = storage.music as Book | null; return x?.user && x.tops ? x : undefined })()
let error = '', tried = 0, running = false
/** Change à chaque lecture (réussie ou non) */
let version = 0
const subs = new Set<() => void>()
const tell = () => { version++; subs.forEach((f) => f()) }
/** Ce que chaque écran ouvert veut voir */
const wants = new Map<object, { acc: MusicAccount; periods: string[] }>()

function nextJob() {
  for (const { acc, periods } of wants.values()) {
    if (book?.user !== nameOf(acc)) book = { user: nameOf(acc), tops: {} } // autre compte : on repart de zéro
    const now = new Date(), period = usefulPeriods(periods, book.since, dayKey(now)).findLast((p) => isDue(p, book!.tops[p], now)) // du plus récent au plus ancien : la première lecture dit où commence le compte
    if (period) return { acc, period }
  }
}

async function run(now = false) {
  if (running || document.visibilityState !== 'visible' || (!now && error && Date.now() - tried < RETRY)) return
  running = true
  try {
    for (let job = nextJob(); job; job = nextJob()) {
      tried = Date.now()
      const { tops, since } = await readTops(job.acc, job.period, new Date())
      if (book?.user !== nameOf(job.acc)) continue // compte changé pendant la lecture
      // Un historique plus ancien vient d'arriver : les mois déjà lus sont à refaire
      const older = since && book.since !== undefined && (!book.since || since < book.since)
      book = { ...book, since: since || book.since || '', tops: { ...(older ? {} : book.tops), [job.period]: tops } }
      error = ''
      storage.saveMusic(book)
      tell()
    }
  } catch (e) { error = (e instanceof MusicError ? e : musicError()).message; tell() }
  running = false
}

/** `periods` : `WEEK` ou des mois (« 2026-12 »), additionnés. `tops` absent = rien lu encore ; `whole` = aucune période ne manque */
export function useMusic(periods: string[]) {
  const { data: { listenbrainz: acc } } = useStore(), day = useToday()
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => version)
  const mine = acc && book?.user === nameOf(acc) ? book : undefined, key = periods.join()
  const useful = acc ? usefulPeriods(periods, mine?.since, day) : []
  useEffect(() => {
    if (!acc) return
    const id = {}
    wants.set(id, { acc, periods: key.split(',') })
    void run()
    const t = setInterval(() => void run(), 60e3)
    return () => { wants.delete(id); clearInterval(t) }
  }, [acc, key])
  useReturn(() => void run())
  const known = mine ? useful.map((p) => mine.tops[p]).filter((t) => !!t) : []
  const whole = known.length === useful.length
  return { acc, since: mine?.since, tops: mergeTops(known), whole, waiting: !whole && !error, error: useful.length && error ? error : undefined, retry: () => void run(true) }
}
