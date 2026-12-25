// Bilan de l'année : une affiche par sujet. En grille dans Récap, ou en plein écran, une affiche à la fois.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store'
import { useDataFile } from '../dataFile'
import { useToday } from '../clock'
import { Icon } from '../icons'
import { keyToDate } from '../dates'
import { euros0 } from '../budget/logic'
import { yearRecap } from '../monthRecap'
import type { StatsFile } from '../types'

const s = (n: number) => (n > 1 ? 's' : '')
const monthName = (m: string) => { const t = keyToDate(`${m}-01`).toLocaleDateString('fr-FR', { month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1) }
export interface Poster { k: string; c: string; emoji: string; title: string; big: string; text: string }

/** Les affiches de l'année : seulement les sujets qui ont quelque chose à dire */
export function useYearPosters(year: number): Poster[] {
  const { data, sports } = useStore()
  const { data: stats } = useDataFile<StatsFile>('stats.json')
  const r = yearRecap(data, sports, year, useToday(), stats?.foot?.psg?.years)
  const { films, series, livres, best } = r.medias, seen = films + series + livres
  return [
    r.perfume && { k: 'parfum', c: '#d6409f', emoji: '🌸', title: `Ton parfum de ${year}`, big: r.perfume.name, text: `Porté ${r.perfume.days} jour${s(r.perfume.days)}${r.perfume.different > 1 ? `, sur ${r.perfume.different} parfums différents` : ''}.${r.compliments ? ` ${r.compliments.count} compliment${s(r.compliments.count)} noté${s(r.compliments.count)}, surtout avec ${r.compliments.top}.` : ''}` },
    r.shoes && { k: 'paire', c: '#6a5cf0', emoji: '👟', title: 'Ta paire la plus portée', big: r.shoes.name, text: `${r.shoes.days} jour${s(r.shoes.days)} aux pieds.${r.piece ? ` Côté fringues : ${r.piece.name}, ${r.piece.days} fois.` : ''}` },
    !r.shoes && r.piece && { k: 'piece', c: '#6a5cf0', emoji: '👕', title: 'Ta pièce la plus portée', big: r.piece.name, text: `Portée ${r.piece.days} jour${s(r.piece.days)}.` },
    r.psg && { k: 'psg', c: '#3e63dd', emoji: '⚽', title: `Le PSG en ${year}`, big: `${r.psg.v} victoire${s(r.psg.v)}`, text: `${r.psg.n} nul${s(r.psg.n)}, ${r.psg.d} défaite${s(r.psg.d)}, ${r.psg.gf} buts marqués et ${r.psg.ga} encaissés en match officiel.` },
    r.pronos && { k: 'pronos', c: '#8e4ec6', emoji: '🔮', title: 'Tes pronos', big: r.pronos.title ?? `${r.pronos.points} point${s(r.pronos.points)}`, text: `${r.pronos.points} point${s(r.pronos.points)} en ${r.pronos.played} prono${s(r.pronos.played)}.` },
    r.money && (r.money.months > 1
      ? { k: 'budget', c: '#0090ff', emoji: '💸', title: 'Ton mois le plus cher', big: monthName(r.money.worst.month), text: `${euros0(r.money.worst.spent)} dépensés ce mois-là, ${euros0(r.money.spent)} sur les ${r.money.months} mois notés. Le plus gros poste : ${r.money.top.name} (${euros0(r.money.top.total)}).` }
      : { k: 'budget', c: '#0090ff', emoji: '💸', title: 'Tes dépenses', big: euros0(r.money.spent), text: `Notées en ${monthName(r.money.worst.month).toLowerCase()}. Le plus gros poste : ${r.money.top.name} (${euros0(r.money.top.total)}).` }),
    seen > 0 && { k: 'medias', c: '#f76b15', emoji: '🎬', title: 'Sur ton écran', big: `${films || series || livres} ${films ? `film${s(films)}` : series ? `série${s(series)}` : `livre${s(livres)}`}`, text: [films && series && `${series} série${s(series)}`, (films || series) && livres && `${livres} livre${s(livres)}`].filter(Boolean).map((x) => `Et ${x}.`).join(' ') + (best ? ` Ton préféré : ${best.title} ${'★'.repeat(best.rating!)}` : '') },
    r.games.length > 0 && { k: 'jeux', c: '#12a594', emoji: '🕹️', title: r.games.length > 1 ? 'Jeux terminés' : 'Jeu terminé', big: r.games.length > 1 ? String(r.games.length) : r.games[0], text: r.games.length > 1 ? r.games.join(', ') : 'Générique de fin vu.' },
    r.outings.total > 0 && { k: 'sorties', c: '#30a46c', emoji: '🎉', title: 'Tes sorties', big: String(r.outings.total), text: `Événement${s(r.outings.total)} perso${r.outings.rdv ? `, dont ${r.outings.rdv} RDV pris depuis ton lien` : ''}.` },
    r.places.length > 0 && { k: 'lieux', c: '#ad7f58', emoji: '🍽️', title: r.places.length > 1 ? 'Nouveaux lieux testés' : 'Nouveau lieu testé', big: r.places.length > 1 ? String(r.places.length) : r.places[0], text: r.places.length > 1 ? r.places.slice(0, 6).join(', ') : '' },
    r.words.count > 0 && { k: 'mots', c: '#46a2b8', emoji: '📝', title: 'Ton année en mots', big: r.words.count === 1 ? '1 jour raconté' : `${r.words.count} jours racontés`, text: r.words.some.map(([d, w]) => `${keyToDate(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} : « ${w} »`).join('\n') },
    r.tasks > 0 && { k: 'travail', c: '#8d8d86', emoji: '💼', title: 'Au travail', big: String(r.tasks), text: `Tâche${s(r.tasks)} faite${s(r.tasks)}.` },
  ].filter((x) => !!x).map((x) => ({ ...x, text: x.text.replace(/ ([:;!?»])/g, '\u00a0$1') }))
}

/** Plein écran : toucher à droite avance, à gauche recule ; flèches et Échap au clavier. Rien ne défile tout seul. */
export function YearStory({ year, posters, onClose }: { year: number; posters: Poster[]; onClose: () => void }) {
  const [i, setI] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const slides = [
    { k: 'debut', c: '#d8121f', emoji: '🏁', title: 'Drapeau à damier', big: String(year), text: 'Ton année, d’après ce que tu as noté dans Paddock.' },
    ...posters,
    { k: 'fin', c: '#d8121f', emoji: '🥂', title: 'C’était', big: String(year), text: 'Ces affiches restent dans Récap, onglet « Année ».' },
  ]
  const go = (n: number) => (i + n >= slides.length ? onClose() : setI(Math.max(0, i + n)))
  useEffect(() => { box.current?.focus() }, [])
  const x = slides[i], long = x.big.length
  return createPortal(
    <div ref={box} className="story" role="dialog" aria-modal="true" aria-label={`Bilan ${year}`} tabIndex={-1} style={{ '--c': x.c } as React.CSSProperties}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }}>
      <div className="story-top">
        <div className="story-bars" aria-hidden="true">{slides.map((y, k) => <i key={y.k} className={k <= i ? 'on' : ''} />)}</div>
        <button type="button" className="round" aria-label="Fermer" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="story-slide" key={x.k} aria-live="polite">
        <span className="story-emoji" aria-hidden="true">{x.emoji}</span>
        <p className="story-title">{x.title}</p>
        <strong className={long > 22 ? 'long' : long > 11 ? 'mid' : ''}>{x.big}</strong>
        {x.text && <p>{x.text}</p>}
      </div>
      <button type="button" className="story-tap" aria-label="Affiche précédente" disabled={!i} onClick={() => go(-1)} />
      <button type="button" className="story-tap next" aria-label={i === slides.length - 1 ? 'Terminer' : 'Affiche suivante'} onClick={() => go(1)} />
    </div>,
    document.body,
  )
}
