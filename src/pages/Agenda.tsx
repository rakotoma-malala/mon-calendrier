// Page ouverte dans Safari depuis Paddock (#/agenda/<événement>) : Safari sait ajouter un fichier calendrier, une app
// installée pas toujours. Tout est dans l'adresse, après le # : rien n'est envoyé au site, ni lu dans Paddock.
import { useEffect, useState } from 'react'
import { unpack } from '../ics'
import { openIcs } from '../sendLink'

export default function Agenda({ id }: { id: string }) {
  // L'événement quitte l'adresse (il ne reste pas dans l'historique de Safari) mais suit la page : une nouvelle version
  // de l'app la recharge toute seule, et elle afficherait « Lien vide »
  const [packed] = useState(() => (id === 'ouvert' ? String((history.state as { agenda?: string } | null)?.agenda ?? '') : id))
  const e = unpack(packed)
  useEffect(() => { document.title = 'Ajouter au calendrier'; history.replaceState({ agenda: packed }, '', '#/agenda/ouvert') }, [packed])
  if (!e) return <main className="dispo"><section className="card stack"><h1>Lien vide</h1><p className="muted">Retourne dans Paddock et touche encore « Passer par Safari ».</p></section></main>
  return (
    <main className="dispo handoff">
      <section className="card stack">
        <h1>{e.title}</h1>
        <p className="muted">{e.when}</p>
        <button type="button" className="primary" onClick={() => openIcs(e.ics)}>Ajouter au Calendrier</button>
        <small className="muted">L’iPhone te montre la fiche : touche « Ajouter ». Tu peux ensuite fermer cette page.</small>
      </section>
    </main>
  )
}
