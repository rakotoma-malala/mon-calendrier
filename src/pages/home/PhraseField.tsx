// « Une phrase et c'est noté » : le champ de l'accueil, ce qui a été compris, et la validation (règles : `src/phrase.ts`).
import { useState } from 'react'
import { uid, useStore } from '../../store'
import { useAgenda } from '../../useAgenda'
import { useItemEditor } from '../../ItemEditor'
import { useMinute, useToday } from '../../clock'
import { Icon } from '../../icons'
import { euros } from '../../budget/logic'
import { isPlan } from '../../agenda'
import { availability } from '../../work'
import { addPhrase, missing, phraseCategory, phraseSpan, phraseWhen, readPhrase, type Phrase, type PhraseKind } from '../../phrase'
import { timeLabel } from '../../dates'

/** Durée supposée sans heure de fin, pour prévenir que c'est déjà pris */
const USUAL = 90 * 60e3
const KINDS: [PhraseKind, string][] = [['perso', '🙋 Événement'], ['tache', '✓ Tâche'], ['depense', '💸 Dépense'], ['courses', '🛒 Courses']]
const EXAMPLES = ['dîner vendredi 20h', 'kebab 12 €', 'lait, œufs, pain', 'coiffeur le 12 à 14h30', 'ciné samedi soir', 'appeler Léa demain']

/** Le bouton « + » : seul en pleine largeur si le champ est masqué */
export function AddButton({ wide }: { wide?: boolean }) {
  const { create } = useItemEditor()
  return wide ? <button type="button" className="add-wide primary" onClick={() => create('plus')}>+ Ajouter</button>
    : <button type="button" className="primary add-plus" aria-label="Ajouter autre chose" onClick={() => create('plus')}><Icon name="plus" size={24} /></button>
}

export function PhraseField() {
  const { data, update } = useStore()
  const { create } = useItemEditor()
  const day = useToday()
  useMinute()
  const [text, setText] = useState('')
  const [force, setForce] = useState<PhraseKind>()
  const p = readPhrase(text, new Date(), { usuals: Object.keys(data.usuals), force })
  const need = p && missing(p)
  const clear = () => { setText(''); setForce(undefined) }
  const add = () => {
    if (!p || need) return
    const ids = Array.from({ length: Math.max(1, p.items.length) }, uid)
    update((d) => addPhrase(d, p, day, ids), p.kind === 'courses' ? `${p.items.length > 1 ? `${p.items.length} articles ajoutés` : 'Ajouté'} aux courses` : `${p.title} : c’est noté`)
    clear()
    ;(document.activeElement as HTMLElement | null)?.blur()
  }
  /** La fiche complète, déjà remplie */
  const details = () => {
    if (!p) return
    create(p.kind === 'depense' ? 'depense' : p.kind === 'tache' ? 'tache' : 'perso', p.day, { title: p.title, time: p.time, end: p.end, amount: p.amount, income: p.income, allDay: p.kind === 'perso' && !p.time, lastDay: p.lastDay, repeat: p.repeat })
    clear()
  }
  return (
    <form className={`phrase${p ? ' open' : ''}`} onSubmit={(e) => (e.preventDefault(), add())}>
      <div className="phrase-line">
        <span className="phrase-box">
          <input value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value.trim()) setForce(undefined) }} aria-label="Noter en une phrase" placeholder={`Ex. ${EXAMPLES[Number(day.slice(8)) % EXAMPLES.length]}`} enterKeyHint="done" autoComplete="off" />
          {text && <button type="button" className="phrase-x" aria-label="Effacer" onClick={clear}><Icon name="close" size={18} /></button>}
        </span>
        <AddButton />
      </div>
      {p && (
        <div className="phrase-seen">
          <div className="chips wrap" role="group" aria-label="C’est quoi ?">{KINDS.map(([k, l]) => <button type="button" key={k} className={p.kind === k ? 'on' : ''} aria-pressed={p.kind === k} onClick={() => setForce(k)}>{l}</button>)}</div>
          <div aria-live="polite"><Seen p={p} day={day} need={need} /></div>
          <div className="row">
            <button className="grow" disabled={!!need}>Ajouter</button>
            {p.kind !== 'courses' && <button type="button" onClick={details}>Plus de détails</button>}
          </div>
        </div>
      )}
    </form>
  )
}

/** Ce que l'app a compris, en clair */
function Seen({ p, day, need }: { p: Phrase; day: string; need?: string }) {
  const { data } = useStore()
  const agenda = useAgenda()
  if (need) return <p className="phrase-need">{need}</p>
  if (p.kind === 'courses') return <p className="phrase-what"><strong>{p.items.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(', ')}</strong><small>dans ta liste de courses</small></p>
  const when = phraseWhen(p, day)
  if (p.kind === 'depense') return <p className="phrase-what"><strong>{p.income ? '+' : ''}{euros(p.amount!)} · {p.title}</strong><small>{phraseCategory(p, data)}, {when}</small></p>
  const span = phraseSpan(p), from = new Date(span.start), endOf = (x: { start: string; end?: string }) => (x.end ? new Date(x.end) : new Date(new Date(x.start).getTime() + USUAL)), to = endOf(span)
  // Déjà pris à cette heure-là (deux choses « toute la journée » ne se gênent pas)
  const clash = p.time ? agenda.day(p.day).events.find((i) => isPlan(i) && !i.done && new Date(i.start) < to && endOf(i) > from) : undefined
  const work = p.kind === 'perso' && !p.lastDay ? availability(data.work, span.start, span.end, span.allDay) : null
  return (
    <p className="phrase-what">
      <strong>{p.title}</strong>
      <small>{when.charAt(0).toUpperCase() + when.slice(1)}{p.time ? '' : p.kind === 'perso' ? ', toute la journée. Ajoute « 20h » pour une heure.' : ''}</small>
      {clash ? <small className="warn">⚠️ Déjà prévu : {clash.title} à {timeLabel(clash.start)}</small> : work && <small>{work}</small>}
    </p>
  )
}
