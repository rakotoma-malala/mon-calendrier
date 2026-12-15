// Compositions d'un match du PSG, lues à la demande sur l'API publique d'ESPN (sans clé),
// directement depuis le téléphone : elles sont publiées environ 1 h avant le coup d'envoi.
import { useEffect, useState } from 'react'

const API = 'https://site.api.espn.com/apis/site/v2/sports/soccer'
const PSG_ESPN = 160

interface Player { name: string; num?: string; pos?: string; starter: boolean }
interface Team { name: string; formation?: string; players: Player[] }

async function get(url: string) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

/** Retrouve le match ESPN le plus proche de l'heure prévue (à 6 h près) */
async function findEvent(start: string): Promise<string | null> {
  const t = new Date(start).getTime()
  const lists = await Promise.allSettled([get(`${API}/all/teams/${PSG_ESPN}/schedule?fixture=true`), get(`${API}/all/teams/${PSG_ESPN}/schedule`)])
  const events = lists.flatMap((l) => (l.status === 'fulfilled' ? l.value.events ?? [] : []))
  if (!events.length && lists.every((l) => l.status === 'rejected')) throw (lists[0] as PromiseRejectedResult).reason
  const best = events
    .map((e: { id: string; date: string }) => ({ id: e.id, d: Math.abs(new Date(e.date).getTime() - t) }))
    .sort((a: { d: number }, b: { d: number }) => a.d - b.d)[0]
  return best && best.d < 6 * 3600e3 ? best.id : null
}

async function lineups(id: string): Promise<Team[]> {
  const j = await get(`${API}/all/summary?event=${id}`)
  return (j.rosters ?? []).map((r: any) => ({
    name: r.team?.displayName ?? '',
    formation: r.formation,
    players: (r.roster ?? []).map((p: any) => ({
      name: p.athlete?.displayName ?? '?', num: p.jersey, pos: p.position?.abbreviation, starter: !!p.starter,
    })),
  })).filter((t: Team) => t.players.length)
}

export default function Lineup({ start }: { start: string }) {
  const [state, setState] = useState<{ teams?: Team[]; msg?: string; loading?: boolean }>({ loading: true })
  const kickoff = new Date(start).getTime()

  useEffect(() => {
    let stop = false
    const load = async () => {
      try {
        const id = await findEvent(start)
        if (stop) return
        if (!id) return setState({ msg: 'Match introuvable chez ESPN.' })
        const teams = await lineups(id)
        if (stop) return
        if (teams.length) return setState({ teams })
        const mins = Math.round((kickoff - Date.now()) / 60e3)
        setState({ msg: mins > 70 ? `Les compos sortent environ 1 h avant le coup d'envoi (dans ${mins > 120 ? `${Math.round(mins / 60)} h` : `${mins} min`}).` : 'Compos pas encore publiées, je réessaie toutes les 2 minutes…' })
      } catch {
        if (!stop) setState({ msg: 'Compos indisponibles (source injoignable). Réessaie plus tard.' })
      }
    }
    load()
    // Fenêtre où les compos tombent : on revérifie toutes les 2 min tant que c'est ouvert.
    const timer = setInterval(() => Math.abs(kickoff - Date.now()) < 2 * 3600e3 && load(), 120e3)
    return () => { stop = true; clearInterval(timer) }
  }, [start])

  if (state.loading) return <p className="muted lineup">Recherche des compos…</p>
  if (!state.teams) return <p className="muted lineup">{state.msg}</p>
  return (
    <div className="lineup">
      {state.teams.map((t) => (
        <div key={t.name}>
          <strong>{t.name}{t.formation ? ` · ${t.formation}` : ''}</strong>
          <ol>{t.players.filter((p) => p.starter).map((p) => <li key={p.name}><span className="muted">{p.num}</span> {p.name} <small className="muted">{p.pos}</small></li>)}</ol>
          {t.players.some((p) => !p.starter) && (
            <small className="muted">Remplaçants : {t.players.filter((p) => !p.starter).map((p) => p.name).join(', ')}</small>
          )}
        </div>
      ))}
    </div>
  )
}
