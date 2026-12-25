// Ta monoplace, en haut du Garage : elle porte la livrée, et toucher ouvre le choix des couleurs.
import { Art } from '../../art/Art'
import { voiture } from '../../art/voiture'
import { Icon } from '../../icons'
import { useItemEditor } from '../../ItemEditor'
import { useLivery } from '../../useLivery'

export function CarCard() {
  const { livery } = useLivery(), { create } = useItemEditor()
  return (
    <button type="button" className="car" onClick={() => create('livree')} aria-label={`Ta livrée : ${livery.name}. Changer les couleurs de l’app`}>
      <Art key={livery.id} of={voiture(livery)} />
      <span className="car-name"><small>Ta livrée</small><b>{livery.name}</b></span>
      <span className="car-go"><Icon name="brush" size={18} /> Changer</span>
    </button>
  )
}
