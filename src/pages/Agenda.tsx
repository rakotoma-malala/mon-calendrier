// Page ouverte dans Safari depuis Paddock (#/agenda/<événement>) : Safari sait ajouter un fichier calendrier, une app
// installée pas toujours. Tout est dans l'adresse, après le # : rien n'est envoyé au site, ni lu dans Paddock.
import { useEffect, useState } from 'react'
import { icsHref, unpack } from '../ics'

export default function Agenda({ id }: { id: string }) {
  const [e] = useState(() => unpack(id))
  // L'événement ne reste pas dans l'historique de Safari
  useEffect(() => { document.title = 'Ajouter au calendrier'; history.replaceState(null, '', '#/agenda/ouvert') }, [])
  if (!e) return <main className="dispo"><section className="card stack"><h1>Lien vide</h1><p className="muted">Retourne dans Paddock et touche encore « Passer par Safari ».</p></section></main>
  return (
    <main className="dispo handoff">
      <section className="card stack">
        <h1>{e.title}</h1>
        <p className="muted">{e.when}</p>
        <a className="as-button primary" href={icsHref(e.ics)}>Ajouter au Calendrier</a>
        <small className="muted">L’iPhone te montre la fiche : touche « Ajouter ». Tu peux ensuite fermer cette page.</small>
      </section>
    </main>
  )
}
