import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ErrorBoundary } from './ErrorBoundary'
import { StoreProvider } from './store'
import { ItemEditorProvider } from './ItemEditor'
import { ShareProvider } from './ShareProvider'
import { BudgetUpkeep } from './budget/budget'
import Dispo from './pages/Dispo'
import { registerSW } from 'virtual:pwa-register'

// Mise à jour immédiate : dès qu'une nouvelle version est en ligne, l'app se recharge toute seule.
const update = registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => reg.update().catch(() => {})
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    setInterval(check, 30 * 60 * 1000)
  },
})
void update

// Lien partagé (#/dispo/<id>) : page publique, sans les données de Paddock
const dispo = location.hash.match(/^#\/dispo\/([\w-]+)/)?.[1]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {dispo ? (
      <ErrorBoundary>
        <Dispo id={dispo} />
      </ErrorBoundary>
    ) : (
      <StoreProvider>
        <BudgetUpkeep />
        <ShareProvider>
          <ItemEditorProvider>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </ItemEditorProvider>
        </ShareProvider>
      </StoreProvider>
    )}
  </StrictMode>,
)
