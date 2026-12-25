// Une ligne de « À voir », sur l'accueil : toucher fait l'action (`onClick`) ou déplie le détail (`children`).
import { useState, type ReactNode, type Ref } from 'react'
import { Icon, type IconName } from '../../icons'

interface Props {
  icon: IconName
  title: string
  detail?: string
  /** En retard : le détail passe en rouge */
  late?: boolean
  /** À droite, à la place de la flèche (points gagnés, J-12) */
  end?: ReactNode
  /** Bouton à droite, à la place de la flèche (« Reprendre ») */
  action?: ReactNode
  onClick?: () => void
  children?: ReactNode
  ref?: Ref<HTMLLIElement>
}

export function Nudge({ icon, title, detail, late, end, action, onClick, children, ref }: Props) {
  const [open, setOpen] = useState(false)
  const line = <>
    <span className="nudge-icon"><Icon name={icon} /></span>
    <span className="grow"><b>{title}</b>{detail && <small className={late ? 'no' : undefined}>{detail}</small>}</span>
  </>
  return (
    <li className="nudge" ref={ref}>
      {onClick || children ? (
        <button type="button" className="line" onClick={onClick ?? (() => setOpen(!open))} aria-expanded={onClick ? undefined : open}>
          {line}{end ?? (!action && <span className={`jr-caret${open ? ' open' : ''}`} aria-hidden="true">›</span>)}
        </button>
      ) : <div className="line">{line}</div>}
      {action}
      {open && <div className="nudge-more">{children}</div>}
    </li>
  )
}
