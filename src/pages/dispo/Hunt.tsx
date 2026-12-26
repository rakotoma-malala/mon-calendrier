// Carnet de chasse : les secrets trouvés en pastilles, puis les indices de ce qui reste.
import { nb, SECRET_IDS, SECRETS, type SecretId } from '../../fun'

export function Hunt({ found }: { found: ReadonlySet<SecretId> }) {
  const main = SECRET_IDS.filter((id) => !SECRETS[id].rare), rare = SECRET_IDS.filter((id) => SECRETS[id].rare && found.has(id))
  const left = main.filter((id) => !found.has(id)), got = [...main.filter((id) => found.has(id)), ...rare], n = main.length - left.length
  return (
    <details className="hunt">
      <summary>🔎 {n}/{main.length} secrets trouvés{rare.length > 0 && ` + ${rare.length} rare${rare.length > 1 ? 's' : ''} 💎`}</summary>
      <p>{n === main.length ? 'Tout est trouvé. Il ne reste que les rares, et eux ne préviennent pas.' : 'Un indice par secret. Il ne va pas beaucoup t’aider. ✍️ = ça s’écrit dans une demande.'}</p>
      {got.length > 0 && <ul className="got">{got.map((id) => <li key={id} className={SECRETS[id].rare ? 'rare' : ''}><span aria-hidden="true">{SECRETS[id].emoji}</span> {SECRETS[id].name}</li>)}</ul>}
      {left.length > 0 && <ul className="left">{left.map((id) => <li key={id}><span aria-hidden="true">{SECRETS[id].word ? '✍️' : '🔒'}</span><span>{nb(SECRETS[id].hint)}</span></li>)}</ul>}
    </details>
  )
}
