import { useState, type ReactNode } from 'react'
import type { AgendaItem } from './agenda'
import { sectionById, titled } from './sections'
import { timeLabel } from './dates'
import { parseAmount } from './budget/logic'
import { Icon } from './icons'

/** Carte touchable : aussi utilisable au clavier et par VoiceOver */
export const pressable = (act: () => void) => ({
  role: 'button', tabIndex: 0,
  onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' && e.target === e.currentTarget) act() },
})

/** Titre d'une ligne : un vrai bouton qui couvre toute la ligne (classe `.taps`, une case à cocher reste devant), ou du simple texte s'il n'y a rien à ouvrir */
export const Tap = ({ act, children }: { act?: () => void; children: ReactNode }) => (act ? <button type="button" className="tap" onClick={act}>{children}</button> : <>{children}</>)

/** Case à cocher ronde (tâches, corvées Genshin) */
export const Check = ({ done, toggle, label }: { done: boolean; toggle: () => void; label?: string }) => (
  <button type="button" className={`tick${done ? ' on' : ''}`} aria-label={label ?? (done ? 'Marquer à faire' : 'Marquer comme faite')} aria-pressed={done} onClick={(e) => (e.stopPropagation(), toggle())}>
    <span>{done && <Icon name="check" size={16} />}</span>
  </button>
)

/** `dated` : liste qui mélange plusieurs jours (la date s'ajoute à l'heure) ; `score` : résultat, en grand à droite */
export function ItemRow({ item, onClick, check, dated, score }: { item: AgendaItem; dated?: boolean; score?: string; onClick?: () => void; check?: { done: boolean; toggle: () => void } }) {
  const s = sectionById(item.section)
  return (
    <li className={`item${check?.done ? ' done' : ''}`} style={{ '--c': s.color } as React.CSSProperties}>
      <span className={`item-time${dated ? ' dated' : ''}`}>{dated && <b>{new Date(item.start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</b>}{item.allDay ? (item.kind === 'budget' ? '€' : 'Jour') : timeLabel(item.start)}</span>
      <span className="item-body">
        <span className="item-title">{check && <Check {...check} />}<Tap act={onClick}>{check ? item.title : titled(item)}</Tap></span>
        {item.detail && <span className="item-detail">{item.detail}</span>}
      </span>
      {score && <b className="score">{score}</b>}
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

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>

/** Note sur 5 ; toucher la note actuelle l'enlève */
export const Stars = ({ value = 0, onChange }: { value?: number; onChange: (n: number | undefined) => void }) => (
  <div className="stars" role="group" aria-label="Note sur 5">
    {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} sur 5`} aria-pressed={n <= value} onClick={() => onChange(n === value ? undefined : n)}>{n <= value ? '★' : '☆'}</button>)}
  </div>
)

/** Champ qui garde son nom : vide, le texte gris le dit ; rempli, le nom se met au-dessus (la hauteur ne bouge pas) */
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="field"><span>{label}</span>{children}</label>

/** Montant facultatif en euros (virgule ou point) */
export function PriceInput({ value, onChange, placeholder, autoFocus }: { value?: number; onChange: (n: number | undefined) => void; placeholder: string; autoFocus?: boolean }) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '')
  return <input value={text} inputMode="decimal" placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus} onChange={(e) => { setText(e.target.value); onChange(parseAmount(e.target.value) || undefined) }} />
}

/** Bas d'une fiche : Ajouter (Terminé si `finished` : rien de nouveau après un ajout en chaîne), ou Enregistrer / Annuler / Supprimer */
export const FormButtons = ({ off, finished, onCancel, onDelete }: { off?: boolean; finished?: boolean; onCancel: () => void; onDelete?: () => void }) => (
  finished ? <button type="button" className="primary" onClick={onCancel}>Terminé</button> : onDelete ? (
    <div className="row">
      <button disabled={off}>Enregistrer</button>
      <button type="button" onClick={onCancel}>Annuler</button>
      <button type="button" className="danger" onClick={onDelete}>Supprimer</button>
    </div>
  ) : <button disabled={off}>Ajouter</button>
)

/** Choix unique en pastilles */
export const Choice = <K extends string>({ options, value, onChange }: { options: [K, string][]; value: K; onChange: (k: K) => void }) => (
  <div className="chips wrap">{options.map(([k, l]) => <button type="button" key={k} className={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => onChange(k)}>{l}</button>)}</div>
)

/** Onglets : partout la même forme, et tous visibles (ils passent à la ligne au lieu de sortir de l'écran) */
export const Tabs = <K extends string>({ options, value, onChange }: { options: readonly (readonly [K, string, ...unknown[]])[]; value: K; onChange: (k: K) => void }) => (
  <div className="seg" role="group" aria-label="Afficher">{options.map(([k, l]) => <button type="button" key={k} className={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => onChange(k)}>{l}</button>)}</div>
)

/** Petit nombre : − 1 + */
export const Stepper = ({ label, value, min = 0, max = 99, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (n: number) => void }) => (
  <div className="stepper" role="group" aria-label={label}>
    <button type="button" aria-label={`${label} : un de moins`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
    <b aria-live="polite">{value}</b>
    <button type="button" aria-label={`${label} : un de plus`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
  </div>
)

/** Ligne : texte touchable (modifier) et une action à droite */
export const Line = ({ title, detail, tone, onOpen, check, children }: { /** Case à cocher, à gauche */ check?: ReactNode; title: ReactNode; detail?: ReactNode; tone?: 'warn' | 'no'; onOpen: () => void; children?: ReactNode }) => (
  <li>
    {check}
    <button type="button" className="line" onClick={onOpen}><span><b>{title}</b>{detail && <small className={tone}>{detail}</small>}</span></button>
    {children}
  </li>
)
