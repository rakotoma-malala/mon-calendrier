/** Les cinq feux de départ : allumés pendant le chargement, éteints si le lien ne répond plus */
export const Lights = ({ out }: { out?: boolean }) => <div className={`lights${out ? ' out' : ''}`} aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} />)}</div>

/** Page publique pas encore là : chargement, lien fermé, ou panne avec « Réessayer » */
export function Waiting({ error, gone, retry }: { error?: string; gone?: string; retry: () => void }) {
  if (!error && !gone) return <main className="dispo-wait"><Lights /><p role="status">Tour de chauffe…</p></main>
  return (
    <main className="dispo-wait">
      <Lights out />
      <h1>{gone ? 'Drapeau à damier' : 'Problème au stand'}</h1>
      <p className="muted">{gone ?? `⚠️ ${error}`}</p>
      {!gone && <button className="primary" onClick={retry}>Réessayer</button>}
    </main>
  )
}
