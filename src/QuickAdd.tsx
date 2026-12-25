// Boutons d'ajout sur un jour (feuille « Ajouter » ou calendrier) : la liste vient de `ADD_ACTIONS`.
import { ADD_ACTIONS, actionsFor, type NewKind } from './addActions'
import { Icon } from './icons'
import { useItemEditor } from './ItemEditor'

/** Des choses à ajouter, en deux colonnes ; `main` : les plus courantes, en grand */
export function AddGrid({ kinds, date, main }: { kinds: NewKind[]; date?: string; main?: boolean }) {
  const { create } = useItemEditor()
  return (
    <div className={`more${main ? ' main' : ''}`}>
      {kinds.map((k) => <button type="button" key={k} onClick={() => create(k, date)}><Icon name={ADD_ACTIONS[k].icon} />{ADD_ACTIONS[k].label}</button>)}
    </div>
  )
}

/** Sous le jour choisi du calendrier */
export function QuickAdd({ date }: { date: string }) {
  const { create } = useItemEditor()
  return <div className="chips">{actionsFor('calendar').map(([k, a]) => <button type="button" key={k} onClick={() => create(k, date)}><Icon name={a.icon} size={18} />{a.label}</button>)}</div>
}
