// Deux raccourcis sous les boutons d'ajout : la soirée et la liste de courses.
import { useShopping } from '../../shopping'
import { useItemEditor } from '../../ItemEditor'
import { useNav } from '../../nav'

export function Shortcuts() {
  const { left } = useShopping()
  const { create } = useItemEditor()
  const { openSection } = useNav()
  return (
    <div className="shortcuts">
      <button type="button" onClick={() => create('soir')}><span aria-hidden="true">🎲</span>Ce soir ?</button>
      <button type="button" onClick={() => openSection('courses')}><span aria-hidden="true">🛒</span>Courses{left > 0 && <b>{left}</b>}</button>
    </div>
  )
}
