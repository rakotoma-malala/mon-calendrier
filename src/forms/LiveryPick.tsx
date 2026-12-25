// « Ta livrée » : les couleurs de l'app, essayées en direct sur la voiture (et sur tout le reste, derrière la feuille).
import { Art } from '../art/Art'
import { voiture } from '../art/voiture'
import { LIVERIES, paintOf } from '../livery'
import { useLivery } from '../useLivery'

export function LiveryPick({ onDone }: { onDone: () => void }) {
  const { livery, paint } = useLivery()
  return (
    <div className="form">
      <h2>Ta livrée</h2>
      <div className="car"><Art key={livery.id} of={voiture(livery)} /></div>
      <div className="cars" role="group" aria-label="Couleurs">
        {LIVERIES.map((l) => (
          <button type="button" key={l.id} aria-pressed={l.id === livery.id} className={l.id === livery.id ? 'on' : ''} onClick={() => paint(l.id)}>
            <i style={{ background: paintOf(l) }} aria-hidden="true" />{l.name}
          </button>
        ))}
      </div>
      <p className="muted">Elle change les boutons, la carte du haut et tes affiches à partager. Ton lien, lui, garde ses couleurs.</p>
      <button type="button" className="primary" onClick={onDone}>Terminé</button>
    </div>
  )
}
