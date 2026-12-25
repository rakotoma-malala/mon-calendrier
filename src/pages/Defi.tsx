// Page publique (#/defi/<id>) : les potes pronostiquent les matchs du PSG. Aucune donnée de Paddock ici (pas de store).
import { useEffect, useMemo, useState } from 'react'
import { Stepper } from '../components'
import { duelRanking, duelVerdict, type DuelView, type Score } from '../duel'
import { DEFAULT_NICK } from '../fun'
import { Rain } from '../Rain'
import { kindOf, outcomeOf } from '../scoring'
import { MissingRpc } from '../share'
import { backend } from '../shareClient'
import type { SportEvent } from '../types'
import { visitorMemory } from '../visitorMemory'
import { DuelTable } from './dispo/DuelTable'
import { Waiting } from './dispo/Lights'
import { useRemote } from './dispo/useRemote'

const memory = visitorMemory()
type Match = DuelView['matches'][number]
const when = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const sides = (title: string) => { const [a, b] = title.split(/\s[–-]\s/); return [a ?? 'Domicile', b ?? 'Extérieur'] }
const pts = (n: number) => `${n > 0 ? '+' : ''}${n} pt${n > 1 ? 's' : ''}`

export default function Defi({ id }: { id: string }) {
  const { value, error, load } = useRemote(async () => {
    try { return await backend.duel(id, memory.token()) } catch (e) { if (e instanceof MissingRpc) return null; throw e }
  })
  const [name, setName] = useState(memory.name)
  const [sports, setSports] = useState<SportEvent[]>([])
  const [party, setParty] = useState(0)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/sports.json`).then((r) => r.json()).then((d: { events: SportEvent[] }) => setSports(d.events.filter((e) => kindOf(e) === 'psg'))).catch(() => {})
  }, [])
  // Résultat pas encore publié par l'app : on prend celui du calendrier du site
  const v = useMemo(() => value && { ...value, matches: value.matches.map((m) => { const e = !m.result && sports.find((x) => x.id === m.id); return e ? { ...m, result: outcomeOf(e, 'psg')?.score ?? null } : m }) }, [value, sports])
  const nick = value?.nick || DEFAULT_NICK
  useEffect(() => { document.title = `Bats ${nick} aux pronos` }, [nick])
  if (!v) return <Waiting error={error} gone={value === null ? 'Le défi n’est pas ouvert pour l’instant. Redemande le lien.' : undefined} retry={() => void load()} />

  const now = new Date(), mine = (m: Match) => v.picks.find((p) => p.m === m.id && p.me)
  const next = v.matches.filter((m) => new Date(m.start) > now), past = v.matches.filter((m) => new Date(m.start) <= now).reverse()
  const rows = duelRanking(v, nick)
  const play = async (m: Match, score: Score) => {
    const n = name.trim()
    await backend.playDuel(id, memory.token(), n, m.id, score)
    memory.setName(n)
    setParty(party + 1)
    await load()
  }
  return (
    <main className="dispo defi">
      <section className="pass"><div className="pass-in">
        <span className="defi-icon" aria-hidden="true">⚔️</span>
        <h1>Bats {nick} aux pronos</h1>
        <p className="greet">Score exact 3 pts, bon écart 2 pts, bon résultat 1 pt</p>
      </div></section>
      <label className="field defi-name">C’est qui ?<input maxLength={30} autoComplete="given-name" autoCapitalize="words" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ton prénom, ton blaze…" /></label>
      <h2 className="dispo-dayname">Les prochains matchs</h2>
      {next.length ? next.map((m) => { const p = mine(m); return p
        ? <Played key={m.id} m={m} mine={[p.a, p.b]} nick={nick} />
        : <Play key={m.id} m={m} nick={nick} named={!!name.trim()} onPlay={(s) => play(m, s)} /> })
        : <p className="dispo-empty">Aucun match à venir pour l’instant. Reviens bientôt.</p>}
      <h2 className="dispo-dayname">Le classement</h2>
      {rows.length ? <div className="card"><DuelTable rows={rows} /></div> : <p className="dispo-info">Il se remplit après le premier match.</p>}
      {past.length > 0 && <>
        <h2 className="dispo-dayname">Déjà joués</h2>
        {past.map((m) => <Past key={m.id} m={m} v={v} nick={nick} />)}
      </>}
      <p className="dispo-info">Ton prénom et tes pronos sont visibles par les autres joueurs une fois le match commencé.</p>
      {party > 0 && <Rain key={party} emoji="⚽" />}
    </main>
  )
}

function Play({ m, nick, named, onPlay }: { m: Match; nick: string; named: boolean; onPlay: (s: Score) => Promise<void> }) {
  const [s, setS] = useState<Score>([0, 0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const go = async () => { setBusy(true); setError(undefined); try { await onPlay(s) } catch (e) { setError((e as Error).message) } finally { setBusy(false) } }
  return (
    <form className="card defi-match" onSubmit={(e) => { e.preventDefault(); if (named && !busy) void go() }}>
      <p className="defi-when">{when(m.start)}</p>
      {sides(m.title).map((t, i) => <div key={i} className="stepper-line"><b className="team">{t}</b><Stepper label={`Buts de ${t}`} value={s[i]} max={20} onChange={(n) => setS(i ? [s[0], n] : [n, s[1]])} /></div>)}
      <p className="muted">{m.ready ? `${nick} a déjà joué. Tu verras son prono après le tien.` : `${nick} n’a pas encore joué.`}{m.count > 0 && ` ${m.count} joueur${m.count > 1 ? 's' : ''} déjà sur la grille.`}</p>
      {error && <p className="danger" role="alert">{error}</p>}
      <button className="primary add-wide" disabled={!named || busy}>{busy ? 'Envoi…' : named ? 'Valider, sans retour en arrière' : 'Mets ton prénom pour jouer'}</button>
    </form>
  )
}

const Played = ({ m, mine, nick }: { m: Match; mine: Score; nick: string }) => (
  <section className="card defi-match">
    <p className="defi-when">{when(m.start)}</p>
    <h3>{m.title}</h3>
    <div className="defi-duel"><p><b>{mine.join('–')}</b><small>Toi</small></p><p><b>{m.pick ? m.pick.join('–') : '?'}</b><small>{m.pick ? nick : `${nick} réfléchit encore`}</small></p></div>
  </section>
)

function Past({ m, v, nick }: { m: Match; v: DuelView; nick: string }) {
  const all: { n: string; s: Score; me?: boolean }[] = [...(m.pick ? [{ n: nick, s: m.pick }] : []), ...v.picks.filter((p) => p.m === m.id).map((p) => ({ n: p.n, s: [p.a, p.b] as Score, me: p.me }))]
  return (
    <section className="card defi-match">
      <p className="defi-when">{when(m.start)}</p>
      <h3>{m.title}{m.result ? `\u00a0: ${m.result.join('–')}` : ''}</h3>
      {all.length ? <ul className="defi-picks">{all.map((p, i) => { const x = duelVerdict(p.s, m.result); return <li key={i}><span className="grow">{p.n}{p.me && ' (toi)'}</span><b>{p.s.join('–')}</b>{x && <span className={x.points ? 'pos' : 'muted'}>{pts(x.points)}</span>}</li> })}</ul> : <p className="muted">Personne n’avait joué.</p>}
      {!m.result && <p className="muted">Résultat bientôt.</p>}
    </section>
  )
}
