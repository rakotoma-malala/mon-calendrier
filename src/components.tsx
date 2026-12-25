import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AgendaItem } from './agenda'
import { sectionById } from './sections'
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
        <span className="item-title"><Tap act={onClick}>{item.title}</Tap></span>
        {item.detail && <span className="item-detail">{item.detail}</span>}
      </span>
      {score && <b className="score">{score}</b>}
      {check && <Check {...check} />}
    </li>
  )
}

export function Header({ title, back, action }: { title: string; back?: () => void; action?: ReactNode }) {
  return (
    <header className="header">
      {back && <button className="round" aria-label="Retour" onClick={back}><Icon name="left" /></button>}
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

/** Onglets d'une page : du texte, l'ouvert est souligné. Un troisième élément = le nombre, en discret */
export function Tabs<K extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [K, string, (string | number)?])[]; value: K; onChange: (k: K) => void }) {
  // L'onglet ouvert reste visible, même s'il est au bout de la rangée
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const r = row.current, on = r?.querySelector<HTMLElement>('.on'); if (r && on) r.scrollLeft = on.offsetLeft - (r.clientWidth - on.clientWidth) / 2 }, [value])
  return (
    <div className="tabs" role="group" aria-label="Afficher" ref={row}>
      {tabs.map(([k, l, n]) => <button type="button" key={k} className={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => onChange(k)}>{l}{n !== undefined && <small>{n}</small>}</button>)}
    </div>
  )
}

/** Choix unique : pastilles, ou une seule barre (`bar`) pour deux à quatre mots courts */
export const Choice = <K extends string>({ options, value, onChange, bar }: { options: readonly (readonly [K, string])[]; value: K; onChange: (k: K) => void; bar?: boolean }) => (
  <div className={bar ? 'seg' : 'chips wrap'} role="group">{options.map(([k, l]) => <button type="button" key={k} className={k === value ? 'on' : ''} aria-pressed={k === value} onClick={() => onChange(k)}>{l}</button>)}</div>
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
export const Line = ({ title, detail, tone, onOpen, children }: { title: ReactNode; detail?: ReactNode; tone?: 'warn' | 'no'; onOpen: () => void; children?: ReactNode }) => (
  <li>
    <button type="button" className="line" onClick={onOpen}><span><b>{title}</b>{detail && <small className={tone}>{detail}</small>}</span></button>
    {children}
  </li>
)
