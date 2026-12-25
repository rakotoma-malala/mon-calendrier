// Les chiffres d'un texte défilent jusqu'à leur valeur, à l'arrivée puis à chaque changement (`.odo`, index.css).
// Le vrai nombre reste dans la page, transparent : il donne la largeur, et VoiceOver le lit d'un bloc.
export const Rolling = ({ children }: { children: string }) => (
  <>{children.split(/(\d+)/).map((p, i) => (i % 2 ? (
    <span key={i} className="odo">{p}<em aria-hidden="true">{[...p].map((d, k) => <span key={p.length - k} data-d={d} style={{ '--d': d } as React.CSSProperties}><i /></span>)}</em></span>
  ) : p))}</>
)
