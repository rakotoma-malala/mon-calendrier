// Bilan du mois : une affiche par sujet, seulement ceux qui ont quelque chose à dire.
import { useState } from 'react'
import { useStore } from '../store'
import { Icon } from '../icons'
import { dayKey, keyToDate, monthLabel, today } from '../dates'
import { useToday } from '../clock'
import { euros0 } from '../budget/logic'
import { monthRecap } from '../monthRecap'
import { useMusic } from '../useMusic'
import { listens } from '../music'

const s = (n: number) => (n > 1 ? 's' : '')

export default function MonthRecap() {
  const { data, sports } = useStore()
  const day = useToday()
  // Les tout premiers jours, c'est le mois qui vient de finir qu'on veut lire
  const [month, setMonth] = useState(() => { const d = keyToDate(today()); if (d.getDate() <= 3) d.setDate(0); return dayKey(d).slice(0, 7) })
  const go = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(dayKey(new Date(y, m - 1 + n, 1)).slice(0, 7)) }
  const r = monthRecap(data, sports, month, day)
  const { tops, error } = useMusic([month]), artist = tops?.artists[0], song = tops?.tracks[0]
  const { films, series, livres, best } = r.medias
  const seen = films + series + livres
  const diff = r.money?.before ? Math.round((r.money.spent / r.money.before - 1) * 100) : undefined

  const cards = [
    r.perfume && { k: 'parfum', big: r.perfume.name, text: `Parfum du mois, porté ${r.perfume.days} jour${s(r.perfume.days)}${r.perfume.different > 1 ? ` sur ${r.perfume.different} parfums différents` : ''}${r.compliments ? `. ${r.compliments.count} compliment${s(r.compliments.count)}, surtout avec ${r.compliments.top}` : ''}` },
    artist && song && { k: 'musique', big: artist[0], text: `Artiste du mois, ${listens(artist[1])} sur ${tops!.plays}. Le son en boucle : «\u00a0${song[0]}\u00a0»${song[1] === artist[0] ? '' : ` de ${song[1]}`}, ${song[2]} fois` },
    r.psg && { k: 'psg', big: `${r.psg.v}V\u00a0${r.psg.n}N\u00a0${r.psg.d}D`, text: `Le PSG : ${r.psg.gf} but${s(r.psg.gf)} marqué${s(r.psg.gf)}, ${r.psg.ga} encaissé${s(r.psg.ga)}` },
    r.money && { k: 'budget', big: euros0(r.money.spent), text: [`Dépensé`, r.money.top && `surtout en ${r.money.top.name} (${euros0(r.money.top.total)})`, diff !== undefined && (month < day.slice(0, 7) ? `${diff > 0 ? '+' : ''}${diff} % par rapport au mois d’avant` : undefined)].filter(Boolean).join(', ') },
    r.outings.total > 0 && { k: 'sorties', big: String(r.outings.total), text: `Sortie${s(r.outings.total)}${r.outings.rdv ? `, dont ${r.outings.rdv} RDV pris depuis ton lien` : ''}` },
    seen > 0 && { k: 'medias', big: String(seen), text: [films && `${films} film${s(films)}`, series && `${series} série${s(series)}`, livres && `${livres} livre${s(livres)}`].filter(Boolean).join(', ') + ` terminé${s(seen)}${best ? `. Préféré : ${best.title} ${'★'.repeat(best.rating!)}` : ''}` },
    r.games.length > 0 && { k: 'jeux', big: r.games.length === 1 ? r.games[0] : String(r.games.length), text: r.games.length === 1 ? 'Jeu terminé' : `Jeux terminés : ${r.games.join(', ')}` },
    r.places.length > 0 && { k: 'lieux', big: r.places.length === 1 ? r.places[0] : String(r.places.length), text: r.places.length === 1 ? 'Nouveau lieu testé' : `Nouveaux lieux : ${r.places.join(', ')}` },
    r.words.count > 0 && { k: 'mots', big: String(r.words.count), text: `Jour${s(r.words.count)} raconté${s(r.words.count)}. Le dernier : « ${r.words.some.at(-1)![1]} »` },
    r.tasks > 0 && { k: 'travail', big: String(r.tasks), text: `Tâche${s(r.tasks)} de travail faite${s(r.tasks)}` },
  ].filter((x) => !!x)

  return (
    <>
      <div className="row month-nav">
        <button className="round" aria-label="Mois précédent" onClick={() => go(-1)}><Icon name="left" /></button>
        <strong className="grow center">{monthLabel(keyToDate(`${month}-01`))}{month === day.slice(0, 7) && <small className="muted"> · en cours</small>}</strong>
        <button className="round" aria-label="Mois suivant" disabled={month >= day.slice(0, 7)} onClick={() => go(1)}><Icon name="right" /></button>
      </div>
      {cards.length ? <div className="month">{cards.map((x) => (
        <section key={x.k} className="month-card"><b>{x.big}</b><p>{x.text}</p></section>
      ))}</div> : <p className="empty">Rien de noté ce mois-là.</p>}
      {error && !tops && <p className="muted">Tes écoutes manquent : {error}</p>}
    </>
  )
}
