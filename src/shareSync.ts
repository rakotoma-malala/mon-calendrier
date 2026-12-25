// ---------------------------------------------------------------------------
// Synchro du partage, côté propriétaire, sans affichage : ce qui part au serveur, dans quel ordre, et ce que
// les réponses changent dans l'agenda. Une opération à la fois (accepter pendant une lecture ne se croise pas).
//
// Un RDV accepté absent de l'agenda n'est PAS un RDV supprimé : c'est peut-être une vieille copie ou une sauvegarde
// importée. Seul `dropEvent` (ton geste « Supprimer ») annule chez la personne ; sinon le RDV revient dans l'agenda.
// Pareil pour l'horaire : `rdvAt` retient celui que la personne connaît, on sait donc qui des deux a bougé.
// ---------------------------------------------------------------------------
import type { AppData, SportEvent, UserEvent } from './types'
import { duelMatches } from './duel'
import { DEFAULT_NICK } from './fun'
import { secret, type RdvRequest, type Slot } from './share'
import type { Owner, ShareBackend } from './shareClient'

const ms = (iso: string) => new Date(iso).getTime()
const iso = (t: number) => new Date(t).toISOString()
const theirs = (r: RdvRequest) => `${iso(ms(r.start_at))}|${iso(ms(r.end_at))}`
/** Horaire dans ton agenda ; sans heure de fin, le RDV garde la durée convenue */
const mine = (e: UserEvent, r: RdvRequest) => `${iso(ms(e.start))}|${iso(e.end ? ms(e.end) : ms(e.start) + ms(r.end_at) - ms(r.start_at))}`

const rdvEvent = (r: RdvRequest): UserEvent => ({
  id: `rdv-${r.id}`, section: 'sorties', title: `RDV · ${r.name}${r.motif ? ` · ${r.motif}` : ''}`,
  start: iso(ms(r.start_at)), end: iso(ms(r.end_at)), ...(r.message ? { note: r.message } : {}), rdv: r.id, rdvAt: theirs(r),
})

/** Supprimer un événement perso. Un RDV sera aussi annulé chez la personne, même si le réseau manque maintenant. */
export function dropEvent(d: AppData, id: string): AppData {
  const rdv = d.events.find((e) => e.id === id)?.rdv
  return {
    ...d, events: d.events.filter((e) => e.id !== id),
    ...(rdv && d.share ? { share: { ...d.share, cancel: [...(d.share.cancel ?? []), rdv] } } : {}),
  }
}

/** L'agenda mis d'accord avec les demandes du serveur (la même référence si rien ne change) */
export function mergeRdv(d: AppData, list: RdvRequest[]): AppData {
  const known = new Map(list.map((r) => [r.id, r])), cancel = d.share?.cancel ?? []
  let changed = false
  const events = d.events.flatMap((e) => {
    const r = e.rdv ? known.get(e.rdv) : undefined
    if (!r) return [e]
    // Modifié par la personne (repassé en attente), ou annulé : il sort de l'agenda
    if (r.status !== 'accepted') { changed = true; return [] }
    const here = mine(e, r), there = theirs(r)
    if (here === there ? e.rdvAt === there : e.rdvAt && e.rdvAt !== here) return [e] // d'accord, ou déplacé par toi : à envoyer
    changed = true
    const [start, end] = there.split('|')
    return [here === there ? { ...e, rdvAt: there } : { ...e, start, end, allDay: undefined, rdvAt: there }]
  })
  const here = new Set(events.map((e) => e.rdv))
  const back = list.filter((r) => r.status === 'accepted' && !here.has(r.id) && !cancel.includes(r.id)).map(rdvEvent)
  const left = cancel.filter((id) => known.get(id)?.status === 'accepted')
  if (!changed && !back.length && left.length === cancel.length) return d
  return { ...d, events: [...events, ...back], ...(d.share && left.length !== cancel.length ? { share: { ...d.share, cancel: left.length ? left : undefined } } : {}) }
}

/** Ce que la personne doit apprendre, une fois l'agenda mis d'accord (`mergeRdv`) */
function toSend(d: AppData, list: RdvRequest[]) {
  return list.filter((r) => r.status === 'accepted').flatMap((r): { id: string; to?: { start: string; end: string } }[] => {
    const e = d.events.find((x) => x.rdv === r.id)
    if (!e) return d.share?.cancel?.includes(r.id) ? [{ id: r.id }] : []
    const here = mine(e, r), [start, end] = here.split('|')
    return here === theirs(r) ? [] : [{ id: r.id, to: { start, end } }]
  })
}

/** Ce que l'app affiche du partage */
export interface ShareView {
  requests: RdvRequest[]
  error?: string
  lastSync?: Date
  /** Défi pronos : dernier envoi raté */
  duelError?: string
}

/** Ce que la synchro demande à l'app */
export interface ShareHost {
  /** L'état du moment (`busy` : créneaux à publier) */
  read(): { data: AppData; sports: SportEvent[]; busy: () => Slot[] }
  update(fn: (d: AppData) => AppData, undoLabel?: string): void
  show(p: Partial<ShareView>): void
}

export function shareSync(backend: ShareBackend, host: ShareHost, now = () => new Date()) {
  let requests: RdvRequest[] = []
  /** Dernier surnom et petit mot envoyés, dernier défi envoyé : inutile de les renvoyer à chaque changement d'agenda */
  let sentTexts: string | undefined, sentDuel: string | undefined
  /** Lien déjà connu du serveur */
  let online: string | undefined
  let queue: Promise<unknown> = Promise.resolve()
  const inLine = <T>(job: () => Promise<T>): Promise<T> => {
    const p = queue.then(job)
    queue = p.catch(() => {})
    return p
  }
  const share = () => host.read().data.share
  const patch = (list: RdvRequest[], id: string, p: Partial<RdvRequest>) => list.map((r) => (r.id === id ? { ...r, ...p } : r))
  const settle = (list: RdvRequest[]) => {
    requests = list
    host.show({ requests: list })
    host.update((d) => mergeRdv(d, list))
  }
  const why = (e: unknown) => (e as Error).message

  async function readRequests(o: Owner) {
    try {
      let list = await backend.requests(o)
      // Réponse vide ou bizarre : on garde ce qu'on savait, plutôt que de croire que tout est annulé
      if (!Array.isArray(list)) throw new Error('demandes illisibles')
      try {
        for (const { id, to } of toSend(mergeRdv(host.read().data, list), list)) {
          if (to) await backend.move(o, id, to.start, to.end)
          else await backend.setStatus(o, id, 'cancelled')
          list = patch(list, id, to ? { start_at: to.start, end_at: to.end, moved: true } : { status: 'cancelled' })
        }
      } finally { settle(list) }
      host.show({ error: undefined })
    } catch (e) { host.show({ error: why(e) }) }
  }
  async function sendDuel(o: Owner) {
    const { data, sports } = host.read()
    if (!data.challenge) { sentDuel = undefined; return }
    if (!sports.length) return // calendrier pas encore lu
    const matches = duelMatches(sports, data.predictions, data.challenge.since, now()), key = o.id + JSON.stringify(matches)
    if (key === sentDuel) return
    try { await backend.setDuel(o, matches); sentDuel = key; host.show({ duelError: undefined }) } catch (e) { host.show({ duelError: why(e) }) }
  }
  /** Le partage, créé au besoin et connu du serveur */
  async function ensure(): Promise<Owner> {
    const old = share()
    if (old && online === old.id) return old
    const o = old ?? { id: secret(), owner: secret() }
    await backend.publish(o, host.read().busy())
    if (!old) {
      await backend.setNickname(o, DEFAULT_NICK)
      host.update((d) => (d.share ? d : { ...d, share: o }))
    }
    online = o.id
    return o
  }

  return {
    /** Après chaque changement : créneaux, surnom et petit mot, puis les demandes, puis le défi */
    publish: () => inLine(async () => {
      const o = share()
      if (!o) return
      try {
        await backend.publish(o, host.read().busy())
        const texts = JSON.stringify([o.id, o.nickname, o.note])
        if (texts !== sentTexts) {
          await backend.setNickname(o, o.nickname ?? DEFAULT_NICK)
          await backend.setNote(o, o.note ?? '')
          sentTexts = texts
        }
        online = o.id
        host.show({ lastSync: now() })
      } catch (e) { host.show({ error: why(e) }); return }
      await readRequests(o)
      await sendDuel(o)
    }),
    /** Au retour sur l'app */
    refresh: () => inLine(async () => { const o = share(); if (o) await readRequests(o) }),
    answer: (id: string, status: 'accepted' | 'refused') => inLine(async () => {
      const o = share()
      if (!o) return
      await backend.setStatus(o, id, status)
      settle(patch(requests, id, { status }))
    }),
    ensure: () => inLine(ensure),
    rotate: () => inLine(async () => {
      const o = share(), id = secret()
      if (!o) return
      await backend.rotate(o, id)
      online = id
      host.update((d) => (d.share ? { ...d, share: { ...d.share, id } } : d))
    }),
    disable: () => inLine(async () => {
      const o = share()
      if (!o) return
      // Le lien est déplacé vers un id jeté : l'ancien ne mène plus à rien. Si ça échoue (hors ligne…), le partage
      // reste affiché actif : sans la clé gardée ici, le lien ne pourrait plus jamais être coupé.
      await backend.publish(o, [])
      for (const p of host.read().data.polls) await backend.dropPoll(o, p.id).catch(() => {}) // leur lien à eux marcherait encore
      await backend.rotate(o, secret())
      online = sentDuel = undefined
      requests = []
      host.update((d) => ({ ...d, share: undefined, challenge: undefined, polls: [] }))
      host.show({ requests: [], lastSync: undefined, error: undefined, duelError: undefined })
    }),
    /** false = aucun match à pronostiquer pour l'instant */
    openDuel: (since: string) => inLine(async () => {
      const { data, sports } = host.read(), matches = duelMatches(sports, data.predictions, since, now())
      if (!matches.length) return false
      const o = await ensure()
      await backend.setDuel(o, matches)
      sentDuel = o.id + JSON.stringify(matches)
      host.update((d) => ({ ...d, challenge: { since } }))
      return true
    }),
    /** Cache la page. « Annuler » la rouvre avec son classement : les pronos des potes sont restés sur le serveur */
    closeDuel: () => inLine(async () => {
      await backend.setDuel(await ensure(), [])
      sentDuel = undefined
      host.update((d) => ({ ...d, challenge: undefined }), 'Défi fermé')
    }),
  }
}
