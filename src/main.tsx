import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ErrorBoundary } from './ErrorBoundary'
import { reloadWhenIdle } from './pwaUpdate'
import { registerSW } from 'virtual:pwa-register'

// Mise à jour : cherchée à l'ouverture, au retour sur l'app et toutes les 30 min ; appliquée toute seule.
const update = registerSW({
  immediate: true,
  onNeedRefresh: reloadWhenIdle(() => void update(true)),
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => reg.update().catch(() => {})
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    setInterval(check, 30 * 60 * 1000)
  },
})

const root = createRoot(document.getElementById('root')!)
const show = (el: ReactNode) => root.render(<StrictMode>{el}</StrictMode>)
const failed = () => show(
  <div className="card" style={{ margin: 16 }}>
    <strong>Paddock n’a pas pu se charger.</strong>
    <p className="muted">Vérifie ta connexion. Tes données sont intactes.</p>
    <button onClick={() => location.reload()}>Réessayer</button>
  </div>,
)

// Lien partagé (#/dispo/<id>) : page publique, sans les données (ni le code) de Paddock
const dispo = location.hash.match(/^#\/dispo\/([\w-]+)/)?.[1]
if (dispo) import('./pages/Dispo').then(({ default: Dispo }) => show(<ErrorBoundary><Dispo id={dispo} /></ErrorBoundary>), failed)
else import('./Paddock').then(({ default: Paddock }) => show(<Paddock />), failed)
