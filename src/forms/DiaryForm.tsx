// Un mot par jour : la carte du soir sur l'accueil, la fiche (n'importe quel jour passé) et la liste (Pense-bête › Journal).
import { useState, type ReactNode } from 'react'
import { useDiary, diaryDay, WORD_MAX, wordsOf } from '../diary'
import { Empty, FormButtons } from '../components'
import { keyToDate, monthLabel } from '../dates'
import { useItemEditor } from '../ItemEditor'
import { Nudge } from '../pages/home/Nudge'

/** Accueil, le soir (`homeCards`) : une ligne, et la carte s'en va */
export function DiaryCard() {
  const { create } = useItemEditor()
  return <Nudge icon="📝" title="Ta journée en un mot" detail="Tu le retrouveras dans un an" onClick={() => create('mot')} />
}

export function DiaryForm({ day: given, onDone }: { day?: string; onDone: () => void }) {
  const { diary, save } = useDiary()
  const now = diaryDay(new Date())
  const [day, setDay] = useState(given ?? now)
  const [text, setText] = useState(diary[day] ?? '')
  const old = diary[day]
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { save(day, text); onDone() } }}>
      <h2>📝 Un mot sur ta journée</h2>
      <label className="muted">Jour<input type="date" value={day} max={now} onChange={(e) => { const d = e.target.value; if (d && d <= now) { setDay(d); setText(diary[d] ?? '') } }} /></label>
      <textarea value={text} maxLength={WORD_MAX} rows={3} onChange={(e) => setText(e.target.value)} aria-label="Ton mot" placeholder="Ce qu’il faut retenir, en une phrase" autoFocus={!old} />
      {text.length > WORD_MAX - 30 && <p className="muted">Encore {WORD_MAX - text.length} caractères.</p>}
      <FormButtons off={!text.trim()} onCancel={onDone} onDelete={old ? () => { save(day, ''); onDone() } : undefined} />
    </form>
  )
}

/** Tous les mots, mois par mois */
export function Diary({ open }: { open: (f: (close: () => void) => ReactNode) => void }) {
  const { diary } = useDiary()
  const all = wordsOf(diary), months = [...new Set(all.map(([d]) => d.slice(0, 7)))]
  return <>
    <button className="add-wide" onClick={() => open((x) => <DiaryForm onDone={x} />)}>+ Écrire un mot</button>
    {months.map((m) => (
      <section key={m}>
        <h2 className="day">{monthLabel(keyToDate(`${m}-01`))}</h2>
        <ul className="tasks words">{all.filter(([d]) => d.startsWith(m)).map(([d, text]) => (
          <li key={d}><button type="button" className="line" onClick={() => open((x) => <DiaryForm day={d} onDone={x} />)}><small>{keyToDate(d).toLocaleDateString('fr-FR', { weekday: 'short' })}<b>{+d.slice(8)}</b></small><span>{text}</span></button></li>
        ))}</ul>
      </section>
    ))}
    {!all.length && <Empty>Une phrase par jour suffit. L’accueil te la demande le soir, et elle ressort un an plus tard.</Empty>}
  </>
}
