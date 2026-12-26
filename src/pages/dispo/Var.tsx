// Billet refusé touché : l'assistance vidéo vérifie la décision, et la confirme. Toujours.
export function Var({ done }: { done: boolean }) {
  return (
    <span className={`var${done ? ' done' : ''}`} role="status">
      <svg viewBox="0 0 64 44" aria-hidden="true"><rect x="2" y="2" width="60" height="40" rx="6" pathLength="1" /><text x="32" y="29">VAR</text></svg>
      <b>{done ? 'Après visionnage, c’est toujours flemme.' : 'Vérification en cours…'}</b>
    </span>
  )
}
