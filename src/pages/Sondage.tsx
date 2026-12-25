// Page publique (#/sondage/<id>) : cocher les dates où on peut. Aucune donnée de Paddock ici (pas de store).
import { useEffect, useState } from 'react'
import { DEFAULT_NICK } from '../fun'
import { Icon } from '../icons'
import { POLL_LIMITS, pollCount, slotLabel } from '../poll'
import { Rain } from '../Rain'
import { MissingRpc } from '../share'
import { backend } from '../shareClient'
import { visitorMemory } from '../visitorMemory'
import { Waiting } from './dispo/Lights'
import { useRemote } from './dispo/useRemote'

const memory = visitorMemory()

export default function Sondage({ id }: { id: string }) {
  const { value, error, load } = useRemote(async () => {
    try { return await backend.poll(id, memory.token()) } catch (e) { if (e instanceof MissingRpc) return null; throw e }
  })
  const [name, setName] = useState(memory.name)
  const [picked, setPicked] = useState<number[]>()
  const [state, setState] = useState<{ busy?: boolean; msg?: string; bad?: boolean; n: number }>({ n: 0 })
  const nick = value?.nick || DEFAULT_NICK
  useEffect(() => { document.title = value ? `${value.title} : on se voit quand ?` : 'On se voit quand ?' }, [value])
  if (!value) return <Waiting error={error} gone={value === null ? 'Ce sondage n’existe plus. Redemande le lien.' : undefined} retry={() => void load()} />

  const mine = value.votes.find((v) => v.me), on = picked ?? mine?.s ?? [], rows = pollCount(value.slots, value.votes), chosen = value.chosen
  const toggle = (i: number) => { setPicked(on.includes(i) ? on.filter((x) => x !== i) : [...on, i]); setState({ n: state.n }) }
  const send = async () => {
    if (!name.trim() || state.busy) return
    setState({ ...state, busy: true })
    try {
      await backend.votePoll(id, memory.token(), name.trim(), on)
      memory.setName(name.trim())
      await load()
      setPicked(undefined)
      setState({ n: state.n + 1, msg: on.length ? `C’est noté. ${nick} tranche, et tu verras la date ici.` : 'C’est noté : aucune date ne te va.' })
    } catch (e) {
      setState({ n: state.n, bad: true, msg: `⚠️ ${(e as Error).message}` })
      void load()
    }
  }
  return (
    <main className="dispo sondage">
      <section className="pass"><div className="pass-in">
        <span className="defi-icon" aria-hidden="true">{chosen === undefined ? '🗳️' : '🎉'}</span>
        <h1>{value.title}</h1>
        <p className="greet">{chosen === undefined ? `${nick} propose, tu coches quand tu peux` : `C’est calé, ${slotLabel(value.slots[chosen]).day}`}</p>
      </div></section>
      <form onSubmit={(e) => { e.preventDefault(); void send() }}>
        <div className="slots">
          {rows.map((r) => {
            const l = slotLabel(r.slot), yes = chosen === undefined ? on.includes(r.i) : chosen === r.i
            const who = [...r.who.filter((n) => n !== mine?.n)].join(', ')
            return (
              <button type="button" key={r.i} className={yes ? 'on' : ''} aria-pressed={yes} disabled={chosen !== undefined} onClick={() => toggle(r.i)}>
                <span className={`box${yes ? ' on' : ''}`} aria-hidden="true">{yes && <Icon name="check" size={16} />}</span>
                <span className="grow"><b>{l.day}</b><span>{l.time}</span>{who && <small>{who}</small>}</span>
                <b className="poll-n" aria-label={`${r.who.length} disponible${r.who.length > 1 ? 's' : ''}`}>{r.who.length}</b>
              </button>
            )
          })}
        </div>
        {chosen === undefined && <>
          <label className="field defi-name">C’est qui ?<input maxLength={POLL_LIMITS.name} autoComplete="given-name" autoCapitalize="words" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ton prénom, ton blaze…" /></label>
          <button className="primary add-wide" disabled={!name.trim() || state.busy}>{state.busy ? 'Envoi…' : !name.trim() ? 'Mets ton prénom pour répondre' : mine ? 'Changer ma réponse' : on.length ? 'Envoyer ma réponse' : 'Aucune ne me va'}</button>
        </>}
        {state.msg && <p className={`sent${state.bad ? ' danger' : ''}`} role="status">{state.msg}</p>}
      </form>
      <p className="dispo-info">{chosen === undefined ? 'Ton prénom et tes dates sont visibles par ceux qui ont le lien. Tu peux changer d’avis tant que la date n’est pas choisie.' : 'Le vote est fermé.'}</p>
      {state.n > 0 && !state.bad && on.length > 0 && <Rain key={state.n} emoji="🎉" />}
    </main>
  )
}
