// L'app perso (chargée seulement quand on n'est pas sur un lien partagé).
import App from './App'
import { ErrorBoundary } from './ErrorBoundary'
import { StoreProvider } from './store'
import { NavProvider } from './nav'
import { ItemEditorProvider } from './ItemEditor'
import { ShareProvider } from './ShareProvider'
import { BudgetUpkeep } from './budget/budget'

export default function Paddock() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BudgetUpkeep />
        <ShareProvider>
          <NavProvider>
            <ItemEditorProvider>
              <App />
            </ItemEditorProvider>
          </NavProvider>
        </ShareProvider>
      </StoreProvider>
    </ErrorBoundary>
  )
}
