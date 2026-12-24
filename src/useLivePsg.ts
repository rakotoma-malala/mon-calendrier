// Le direct du PSG : relu toutes les 30 s pendant le match, seulement quand l'app est à l'écran.
import { useEffect, useState } from 'react'
import { useStore } from './store'
import { useMinute } from './clock'
import { findPsgMatch, liveMatch, type LiveMatch } from './espn'
import { liveEvent } from './special'

/** Dernière lecture, gardée quand on change d'écran */
let last: { id: string; live: LiveMatch } | undefined

export function useLivePsg() {
  const { sports } = useStore()
  useMinute()
  const event = liveEvent(sports, new Date())
  const id = event?.id, start = event?.start
  const [live, setLive] = useState(() => (last && last.id === id ? last.live : undefined))
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!id || !start) { setLive(undefined); return }
    let on = true, timer: ReturnType<typeof setTimeout> | undefined, over = last?.id === id && (last.live.state === 'post' || last.live.state === 'off')
    const read = async () => {
      clearTimeout(timer)
      if (!on || over || document.visibilityState !== 'visible') return
      try {
        const espn = await findPsgMatch(start)
        const m = espn && (await liveMatch(espn))
        if (!on) return
        if (m) { last = { id, live: m }; setLive(m); over = m.state === 'post' || m.state === 'off' }
        setError(!m)
      } catch { if (on) setError(true) }
      if (on && !over) timer = setTimeout(read, 30_000)
    }
    void read()
    document.addEventListener('visibilitychange', read)
    return () => { on = false; clearTimeout(timer); document.removeEventListener('visibilitychange', read) }
  }, [id, start])

  return { event, live, error }
}
