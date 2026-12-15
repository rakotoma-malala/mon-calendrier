import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ErrorBoundary } from './ErrorBoundary'
import { StoreProvider } from './store'
import { ItemEditorProvider } from './ItemEditor'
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <ItemEditorProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </ItemEditorProvider>
    </StoreProvider>
  </StrictMode>,
)
