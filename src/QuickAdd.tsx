// Boutons d'ajout sur un jour (feuille « Ajouter » ou calendrier) : la liste vient de `ADD_ACTIONS`.
import { actionsFor } from './addActions'
import { useItemEditor } from './ItemEditor'

export function QuickAdd({ where, date }: { where: 'home' | 'calendar'; date?: string }) {
  const { create } = useItemEditor()
  const actions = actionsFor(where)
  if (where === 'home') return (
    <div className="quick" style={{ gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}>
      {actions.map(([k, a]) => <button key={k} style={{ '--c': a.color } as React.CSSProperties} onClick={() => create(k, date)}><b>{a.icon}</b>{a.label}</button>)}
    </div>
  )
  return (
    <div className="chips">
      {actions.map(([k, a]) => <button key={k} onClick={() => create(k, date)}>{a.icon} {a.label}</button>)}
    </div>
  )
}
