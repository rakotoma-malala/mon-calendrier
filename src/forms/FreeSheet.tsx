// « Je suis libre quand ? » : un message prêt à envoyer, avec tes prochains moments libres (règles : `src/free.ts`).
import { useState } from 'react'
import { useStore } from '../store'
import { useAgenda } from '../useAgenda'
import { useShare } from '../ShareProvider'
import { useMinute } from '../clock'
import { FORMULAS, freeLabel, freeMessage, freeTimes, type Free } from '../free'
import { busySlots, shareUrl } from '../share'
import { sendText } from '../sendLink'
import { useSend } from '../useRemote'
import { flip } from './HomeSettings'
import { isPsg } from '../special'
import { dayKey } from '../dates'

const START = 3
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function FreeSheet() {
  const { sports } = useStore()
  const agenda = useAgenda(), share = useShare()
  useMinute()
  const now = new Date(), free = freeTimes(busySlots(agenda.items, now), now)
  const [ids, setIds] = useState(() => free.slice(0, START).map((f) => f.id))
  const [formula, setFormula] = useState(0)
  /** Texte retouché à la main ; changer un moment ou la formule le refait */
  const [mine, setMine] = useState<string>()
  const [link, setLink] = useState(false)
  const { busy, msg, run } = useSend()
  const picked = free.filter((f) => ids.includes(f.id)), text = mine ?? freeMessage(picked, now, formula)
  // Pour toi seulement, jamais dans le message
  const psg = (f: Free) => f.parts.includes('soir') && sports.some((e) => e.section === 'foot' && isPsg(e.title) && dayKey(new Date(e.start)) === f.day && new Date(e.start).getHours() >= 18)
  const pick = (id: string) => { setIds(flip(ids, id)); setMine(undefined) }
  if (!free.length) return <><h2>Je suis libre quand ?</h2><p className="empty">Rien de libre dans les 2 semaines qui viennent. Respire, et réessaie plus tard.</p></>
  return (
    <div className="form">
      <h2>Je suis libre quand ?</h2>
      <p className="muted">Touche les moments que tu veux proposer.</p>
      <div className="chips wrap">{free.map((f) => <button type="button" key={f.id} className={ids.includes(f.id) ? 'on' : ''} aria-pressed={ids.includes(f.id)} onClick={() => pick(f.id)}>{cap(freeLabel(f, now))}{psg(f) && ' (PSG)'}</button>)}</div>
      {free.some(psg) && <p className="muted">Le PSG joue les soirs marqués. Le message n’en parle pas.</p>}
      <textarea rows={4} value={text} onChange={(e) => setMine(e.target.value)} aria-label="Message" placeholder="Choisis au moins un moment" />
      <button type="button" disabled={!picked.length} onClick={() => { setFormula((formula + 1) % FORMULAS.length); setMine(undefined) }}>Le dire autrement</button>
      {share.id && <label className="check"><input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} /> Ajouter mon lien de partage à la fin</label>}
      <button type="button" className="primary" disabled={busy || !text.trim()} onClick={() => void run(() => sendText(link && share.id ? `${text.trim()}\n${shareUrl(share.id)}` : text.trim()))}>Envoyer</button>
      {msg && <p className="muted" role="status">{msg}</p>}
      <p className="muted">Télétravail et « maybe » ne sont pas proposés. Rien de ton agenda n’est écrit dans le message.</p>
    </div>
  )
}
