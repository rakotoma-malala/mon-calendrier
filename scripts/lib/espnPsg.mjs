// Calendrier ESPN du PSG (toutes compétitions) : une seule lecture, partagée par fetch-sports (agenda) et fetch-stats (forme).
export const PSG_ID = '160'
/** @param {boolean} fixture matchs à venir (sinon joués) @param {number} [season] année de début de saison (sinon la saison en cours) */
export const psgScheduleUrl = (fixture, season) =>
  `https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/${PSG_ID}/schedule${fixture ? '?fixture=true' : season ? `?season=${season}` : ''}`

const score = (x) => {
  const v = x?.score?.value ?? x?.score?.displayValue ?? x?.score
  return v === undefined || v === null || v === '' ? undefined : Number(v)
}

/** Événements ESPN → matchs du PSG lisibles (score seulement une fois le match terminé) */
export function psgGames(events) {
  return (events ?? []).map((e) => {
    const c = e.competitions?.[0] ?? {}
    const side = (k) => c.competitors?.find((x) => x.homeAway === k)
    const home = side('home'), away = side('away')
    const us = c.competitors?.find((x) => x.team?.id === PSG_ID), them = c.competitors?.find((x) => x.team?.id !== PSG_ID)
    const done = Boolean(c.status?.type?.completed)
    return {
      id: String(e.id),
      date: new Date(e.date).toISOString(),
      comp: e.league?.name ?? e.season?.displayName ?? '',
      homeName: home?.team?.displayName ?? '?',
      awayName: away?.team?.displayName ?? '?',
      homeScore: done ? score(home) : undefined,
      awayScore: done ? score(away) : undefined,
      opp: them?.team?.shortDisplayName ?? them?.team?.displayName,
      atHome: us?.homeAway === 'home',
      gf: done ? score(us) : undefined,
      ga: done ? score(them) : undefined,
      done,
    }
  })
}

/** Bilan par année civile, matchs officiels seulement (une séance de tirs au but compte comme un nul). `from` : première année couverte en entier */
export function psgYears(games, from) {
  const years = {}
  for (const g of new Map(games.map((x) => [x.id, x])).values()) {
    if (!g.done || !Number.isFinite(g.gf) || !Number.isFinite(g.ga) || /friendly/i.test(g.comp) || Number(g.date.slice(0, 4)) < from) continue
    const y = (years[g.date.slice(0, 4)] ??= { v: 0, n: 0, d: 0, gf: 0, ga: 0 })
    y[g.gf > g.ga ? 'v' : g.gf < g.ga ? 'd' : 'n']++
    y.gf += g.gf
    y.ga += g.ga
  }
  return years
}
