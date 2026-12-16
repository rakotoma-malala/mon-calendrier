import type { ReactNode } from 'react'
import type { AgendaItem } from './agenda'
import { sectionById } from './sections'
import { timeLabel } from './dates'

export function ItemRow({ item, onClick, check }: { item: AgendaItem; onClick?: () => void; check?: { done: boolean; toggle: () => void } }) {
  const s = sectionById(item.section)
  return (
    <li className="item" onClick={onClick} style={{ '--c': s.color } as React.CSSProperties}>
      <span className="item-time">{item.allDay ? (item.section === 'budget' ? '€' : 'Jour') : timeLabel(item.start)}</span>
      <span className="item-body">
        <span className="item-title">
          {check ? (
            <><button className="link task-box" onClick={(e) => (e.stopPropagation(), check.toggle())}>{check.done ? '✅' : '⬜'}</button> {item.title.replace(/^[✅⬜] /u, '')}</>
          ) : <>{/^\p{Extended_Pictographic}/u.test(item.title) ? item.title : `${s.emoji} ${item.title}`}</>}
        </span>
        {item.detail && <span className="item-detail">{item.detail}</span>}
      </span>
    </li>
  )
}

export function Header({ title, back, action }: { title: string; back?: () => void; action?: ReactNode }) {
  return (
    <header className="header">
      {back ? (
        <button className="link" onClick={back}>
          ‹ Retour
        </button>
      ) : (
        <span />
      )}
      <h1>{title}</h1>
      <span>{action}</span>
    </header>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>
