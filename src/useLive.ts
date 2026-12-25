// Le direct d'un match du PSG ou d'un Grand Prix : relu toutes les 30 s, seulement quand l'app est à l'écran.
// En mode sans spoil, rien n'est lu tant que tu n'as pas demandé à voir.
import { useEffect, useState } from 'react'
import { useStore } from './store'
import { useMinute } from './clock'
import { findPsgMatch, liveMatch, liveRace, type LiveMatch, type LiveRace } from './espn'
import { isSecret } from './spoil'
import type { SportEvent } from './types'

/** Dernières lectures (id de l'événement → direct), gardées quand on change d'écran */
const last = new Map<string, LiveMatch | LiveRace>()
const finished = (l?: LiveMatch | LiveRace) => l?.state === 'post' || l?.state === 'off'

async function read(section: SportEvent['section'], start: string): Promise<LiveMatch | LiveRace | null> {
  if (section === 'moto') return liveRace(start)
  const id = await findPsgMatch(start)
  return id ? liveMatch(id) : null
}

export function useLive(event: Pick<SportEvent, 'id' | 'section' | 'start'> | undefined) {
  const { data } = useStore()
  useMinute()
  const secret = !!event && isSecret(data.spoil, event, new Date())
  const { id, section, start } = event ?? {}
  const [, seen] = useState(0)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!id || !section || !start || secret) return
    let on = true, timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      clearTimeout(timer)
      if (!on || finished(last.get(id)) || document.visibilityState !== 'visible') return
      try {
        const l = await read(section, start)
        if (!on) return
        if (l) { last.set(id, l); seen((n) => n + 1) }
        setError(!l)
      } catch { if (on) setError(true) }
      if (on && !finished(last.get(id))) timer = setTimeout(load, 30_000)
    }
    void load()
    document.addEventListener('visibilitychange', load)
    return () => { on = false; clearTimeout(timer); document.removeEventListener('visibilitychange', load) }
  }, [id, section, start, secret])

  const live = id && !secret ? last.get(id) : undefined
  return { secret, error, match: live && 'home' in live ? live : undefined, race: live && 'rows' in live ? live : undefined }
}
