// Classement du défi pronos : le même dans l'app et sur la page publique (sans store).
import type { Rank } from '../../duel'

const MEDALS = ['🥇', '🥈', '🥉']
export const DuelTable = ({ rows }: { rows: Rank[] }) => (
  <ol className="duel-table">
    {rows.map((r) => (
      <li key={r.key} className={r.me ? 'me' : ''}>
        <span className="duel-place">{MEDALS[r.place - 1] ?? r.place}</span>
        <span className="grow"><b>{r.name}{r.me && ' (toi)'}</b><small className="muted block">{r.played} prono{r.played > 1 ? 's' : ''}{r.exact > 0 && `, ${r.exact} score${r.exact > 1 ? 's' : ''} exact${r.exact > 1 ? 's' : ''}`}</small></span>
        <b className="duel-pts">{r.points}<small>pt{r.points > 1 ? 's' : ''}</small></b>
      </li>
    ))}
  </ol>
)
