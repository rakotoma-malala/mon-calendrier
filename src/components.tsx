import type { ReactNode } from 'react'
import type { AgendaItem } from './agenda'
import { sectionById } from './sections'
import { timeLabel } from './dates'
import { Icon } from './icons'

/** Ligne touchable : aussi utilisable au clavier et par VoiceOver */
export const pressable = (act: () => void) => ({
  role: 'button', tabIndex: 0,
  onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' && e.target === e.currentTarget) act() },
})

/** Case à cocher ronde (tâches, corvées Genshin) */
export const Check = ({ done, toggle }: { done: boolean; toggle: () => void }) => (
  <button type="button" className={`tick${done ? ' on' : ''}`} aria-label={done ? 'Marquer à faire' : 'Marquer comme faite'} aria-pressed={done} onClick={(e) => (e.stopPropagation(), toggle())}>
    <span>{done && <Icon name="check" size={16} />}</span>
  </button>
)
/** Le titre d'une tâche dans l'agenda commence par ⬜/✅ : la vraie case le remplace */
export const bareTitle = (title: string) => title.replace(/^[✅⬜] /u, '')

/** `dated` : liste qui mélange plusieurs jours (la date s'ajoute à l'heure) ; `score` : résultat, en grand à droite */
export function ItemRow({ item, onClick, check, dated, score }: { item: AgendaItem; dated?: boolean; score?: string; onClick?: () => void; check?: { done: boolean; toggle: () => void } }) {
  const s = sectionById(item.section)
  return (
    <li className={`item${check?.done ? ' done' : ''}`} onClick={onClick} {...(onClick ? pressable(onClick) : {})} style={{ '--c': s.color } as React.CSSProperties}>
      <span className={`item-time${dated ? ' dated' : ''}`}>{dated && <b>{new Date(item.start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</b>}{item.allDay ? (item.section === 'budget' ? '€' : 'Jour') : timeLabel(item.start)}</span>
      <span className="item-body">
        <span className="item-title">
          {check ? bareTitle(item.title) : /^\p{Extended_Pictographic}/u.test(item.title) ? item.title : `${s.emoji} ${item.title}`}
        </span>
        {item.detail && <span className="item-detail">{item.detail}</span>}
      </span>
      {score && <b className="score">{score}</b>}
      {check && <Check {...check} />}
    </li>
  )
}

export function Header({ title, icon, back, action }: { title: string; icon?: string; back?: () => void; action?: ReactNode }) {
  return (
    <header className="header">
      {back && <button className="round" aria-label="Retour" onClick={back}><Icon name="left" /></button>}
      {icon && <span className="header-icon" aria-hidden="true">{icon}</span>}
      <h1>{title}</h1>
      {action && <span className="header-action">{action}</span>}
    </header>
  )
}

/** Anneau de progression (tâches du jour) */
export function Ring({ done, total }: { done: number; total: number }) {
  const len = 2 * Math.PI * 18
  return (
    <span className="ring" aria-hidden="true">
      <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" /><circle className="ring-on" cx="22" cy="22" r="18" strokeDasharray={len} strokeDashoffset={len * (1 - (total ? done / total : 0))} /></svg>
      <b>{total ? `${done}/${total}` : '–'}</b>
    </span>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>
