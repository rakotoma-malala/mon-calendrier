// Carnet de chasse : secrets trouvés, indices pour les autres.
import { nb, SECRET_IDS, SECRETS, type SecretId } from '../../fun'

export function Hunt({ found }: { found: ReadonlySet<SecretId> }) {
  const main = SECRET_IDS.filter((id) => !SECRETS[id].rare), rare = SECRET_IDS.filter((id) => SECRETS[id].rare && found.has(id))
  const n = main.filter((id) => found.has(id)).length
  return (
    <details className="hunt">
      <summary>🔎 {n}/{main.length} secrets trouvés{rare.length > 0 && ` + ${rare.length} rare${rare.length > 1 ? 's' : ''} 💎`}</summary>
      <p>{n === main.length ? 'Tout est trouvé. Il ne reste que les rares, et eux ne préviennent pas.' : 'Un indice par secret. Il ne va pas beaucoup t’aider. ✍️ = ça s’écrit dans une demande.'}</p>
      <ul>
        {[...main, ...rare].map((id) => {
          const s = SECRETS[id], ok = found.has(id)
          return <li key={id} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? s.emoji : s.word ? '✍️' : '🔒'}</span><span>{ok ? <b>{s.name}</b> : nb(s.hint)}</span></li>
        })}
      </ul>
    </details>
  )
}
